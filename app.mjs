import {compareStress,stressQueries,distractors} from './stress.mjs?v=stress-1';
import {holdout,holdoutVersion} from './holdout.mjs?v=rejection-1';
import {evaluateRejection} from './rejection.mjs?v=rejection-1';
import {documents,queries} from './corpus.mjs';
import {evaluate,modes,inspectQuery} from './evaluate.mjs?v=rejection-1';
const results=modes.map(mode=>evaluate(documents,queries,mode));
const get=id=>document.getElementById(id);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
function row(values){
  const tr=document.createElement('tr');
  const heading=node('th',values[0]); heading.scope='row'; tr.append(heading,...values.slice(1).map(v=>node('td',v)));
  return tr;
}
const fixed=value=>value===null?'—':value.toFixed(3);
get('metrics').append(...results.map((r,i)=>row([i?'BM25':'Term overlap',fixed(r.mrr),fixed(r.recall),r.unsupportedWithResults+' of '+r.negativeCount])));
for (const [index, result] of results.entries()) {
  for (const slice of result.slices) {
    const label=slice.category+' / '+(index?'BM25':'Term overlap');
    if (slice.positiveCount) get('slice-metrics').append(row([label,slice.positiveCount,fixed(slice.mrr),fixed(slice.recall)]));
    if (slice.negativeCount) get('slice-controls').append(row([label,slice.unsupportedWithResults,slice.negativeCount]));
  }
}
get('corpus').append(...documents.map(d=>node('li',d.id+' · '+d.title+': '+d.body)));
function render(){
  const filter=get('filter').value || 'all';
  const rendered=[];
  for (const [i,q] of queries.entries()){
    const runs=results.map(r=>r.rows[i]);
    if(filter==='misses'&&!runs.some(r=>r.missed.length)||filter==='unsupported'&&q.relevant.length) continue;
    rendered.push(row([q.id+' · '+q.category+': '+q.text,q.relevant.join(', ')||'None',
      ...runs.map(r=>(r.top.join(', ')||'No results')+' / '+(r.missed.join(', ')||'No misses'))]));
  }
  get('results').replaceChildren(...rendered);
  get('status').textContent='Showing '+rendered.length+' of '+queries.length+' synthetic queries.';
}
get('filter').addEventListener('change',render);
render();

const caseSelect=get('case-query');
for(const query of queries){
  const option=node('option',query.id+' · '+query.text);
  option.value=query.id;
  caseSelect.append(option);
}
function renderCase(){
  const query=queries.find(q=>q.id===caseSelect.value) ?? queries[0];
  get('case-status').textContent=query.id+' · '+query.category+(query.relevant.length
    ? ' · '+query.relevant.length+' labeled relevant documents.'
    : ' · Unsupported control: no documents are labeled relevant.');
  const content=[];
  for(const [index,mode] of modes.entries()){
    const label=index?'BM25':'Term overlap';
    const result=inspectQuery(documents,query,mode);
    const evidence=(doc,position,relevance)=>row([label,position,doc.id,relevance,
      doc.shared.join(', ')||'None',doc.score===0?'0 (no match)':String(doc.score)]);
    if(!result.returned.length) content.push(row([label,'No results','—','—','None','—']));
    result.returned.forEach((doc,i)=>content.push(evidence(doc,'Rank '+(i+1),doc.relevant?'Relevant':'Not relevant')));
    result.missed.forEach(doc=>content.push(evidence(doc,'Missed top five','Relevant')));
  }
  get('case-rows').replaceChildren(...content);
}
caseSelect.addEventListener('change',renderCase);
renderCase();

const heldOut=evaluateRejection(documents,holdout);
get('holdout-status').textContent=holdoutVersion+': '+heldOut.unsupportedFalsePositives+' of '+
  heldOut.unsupportedCount+' unsupported cases accepted; '+heldOut.supportedFalseNegatives+' of '+
  heldOut.supportedCount+' supported cases rejected; '+heldOut.supportedWrongAccepted+' of '+
  heldOut.supportedCount+' supported cases accepted with the wrong result.';
get('holdout-rows').append(...heldOut.rows.map((result,index)=>row([
  result.id+' · '+holdout[index].text,holdout[index].relevant.join(', ')||'None',
  result.topId??'No results',result.shared.join(', ')||'None',result.outcome
])));

const stress=compareStress();
const metricPair=(a,b)=>fixed(a)+' → '+fixed(b);
const label=mode=>mode==='bm25'?'BM25':'Term overlap';
get('stress-metrics').append(...modes.map(mode=>{
  const r=stress.results[mode];
  return row([label(mode),metricPair(r.baseline.mrr,r.candidate.mrr),
    metricPair(r.baseline.recall,r.candidate.recall),r.supportedRegressions,r.newUnsupportedResults]);
}));
get('stress-distractors').append(...distractors.map(d=>node('li',d.id+' · '+d.title+': '+d.body)));
const stressFilter=get('stress-filter');
function renderStress(){
  const filter=stressFilter.value||'all';
  const rows=[];
  for(const mode of modes){
    for(const result of stress.results[mode].pairs){
      if(filter==='regressed'&&result.status!=='regressed')continue;
      if(filter==='new-unsupported'&&result.status!=='new unsupported result')continue;
      const query=stressQueries.find(q=>q.id===result.id);
      rows.push(row([label(mode)+' / '+query.id+': '+query.text,query.relevant.join(', ')||'None',
        result.baselineTop.join(', ')||'No results',result.candidateTop.join(', ')||'No results',
        metricPair(result.baselineRR,result.candidateRR),metricPair(result.baselineRecall,result.candidateRecall),result.status]));
    }
  }
  get('stress-rows').replaceChildren(...rows);
  get('stress-status').textContent=stress.version+': '+stress.baselineDocuments+' → '+stress.candidateDocuments+
    ' fictional documents. Showing '+rows.length+' of '+(stressQueries.length*modes.length)+' paired outcomes.';
}
stressFilter.addEventListener('change',renderStress);
renderStress();
