import {documents,queries} from './corpus.mjs';
import {evaluate,modes} from './evaluate.mjs?v=slices-1';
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
