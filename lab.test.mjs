import {holdout,holdoutVersion} from './holdout.mjs';
import {evaluateRejection} from './rejection.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {documents,queries} from './corpus.mjs';
import {evaluate,rank,modes,inspectQuery,scoreDocuments} from './evaluate.mjs';
const docs=['b','a'].map(id=>({id,title:'sign',body:'back in'}));

test('empty, no-match and stable tied retrieval',()=>{
  for(const mode of modes){
    assert.deepEqual(rank(docs,'sign',mode),['a','b']);
    assert.deepEqual(rank(docs,'!',mode),[]);
    assert.deepEqual(rank(docs,'refund',mode),[]);
    assert.deepEqual(rank([],'sign',mode),[]);
  }
});
test('macro scores, missing relevant documents and unsupported controls',()=>{
  const q=(id,text,relevant)=>({id,text,relevant});
  const {mrr,recall,rows,unsupportedWithResults}=evaluate(docs,[
    q('1','sign',['b','b']),q('2','sign',['a','b']),q('3','sign',[])
  ],'bm25',1);
  assert.equal(mrr,.5); assert.equal(recall,.25);
  assert.deepEqual(rows[0].missed,['b']); assert.equal(rows[2].rr,null); assert.equal(unsupportedWithResults,1);
  assert.equal(evaluate(docs,[],'overlap').mrr,null);
  assert.throws(()=>evaluate(docs,[q('1','sign',['x'])],'overlap'),/Invalid relevance/);
});
test('offline CLI matches shared evaluator and labels fixture source',()=>{
  const exec=()=>spawnSync(process.execPath,[fileURLToPath(new URL('./cli.mjs',import.meta.url))],{encoding:'utf8'});
  const cli=exec();
  assert.equal(cli.status,0); assert.equal(cli.stdout,exec().stdout);
  const output=JSON.parse(cli.stdout);
  assert.equal(output.source,'fictional synthetic fixtures');
  assert.ok(queries.length >=20);
  assert.deepEqual(output.holdout,{version:holdoutVersion,...evaluateRejection(documents,holdout)});
  assert.equal(output.holdout.supportedCount,6);
  assert.equal(output.holdout.unsupportedCount,4);
  assert.equal(output.results.bm25.rows.length,queries.length);
  const originalTexts=new Set(queries.map(q=>q.text.toLowerCase()));
  assert.ok(holdout.every(q=>!originalTexts.has(q.text.toLowerCase())));
  for(const mode of modes) assert.deepEqual(output.results[mode],evaluate(documents,queries,mode));
});
test('HTML entry point displays both rankers, query misses and unsupported controls',async t=>{
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
  const el=()=>({children:[],append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},addEventListener(_,fn){this.handler=fn}});
  const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,el()]));
  globalThis.document={getElementById:id=>ids.get(id),createElement:el};
  t.after(()=>delete globalThis.document);
  await import(new URL(html.match(/type="module" src="([^"]+)"/)[1],import.meta.url));
  assert.equal(ids.get('metrics').children.length,2);
  assert.equal(ids.get('holdout-rows').children.length,10);
  assert.match(ids.get('holdout-status').textContent,/unsupported cases accepted;.*supported cases rejected/);
  const supported=ids.get('slice-metrics').children.map(row=>row.children.map(cell=>cell.textContent));
  assert.equal(supported.length,6);
  assert.ok(supported.some(([label,count])=>label==='Synonym / BM25'&&Number(count)===6));
  assert.deepEqual(ids.get('slice-controls').children.map(row=>row.children.map(cell=>cell.textContent)),
    [['Unsupported / Term overlap',2,4],['Unsupported / BM25',2,4]]);
  assert.equal(ids.get('results').children.length,24);
  ids.get('filter').value='misses'; ids.get('filter').handler();
  assert.match(ids.get('status').textContent,/Showing [1-9]/);
  ids.get('filter').value='unsupported'; ids.get('filter').handler();
  assert.equal(ids.get('results').children.length,4);
  const select=ids.get('case-query');
  assert.equal(select.children.length,24);
  select.value='Q14'; select.handler();
  const report=()=>ids.get('case-rows').children.map(row=>row.children.map(cell=>cell.textContent));
  assert.ok(report().some(cells=>cells.includes('No results')));
  assert.ok(report().some(cells=>cells.includes('refund')&&cells.includes('0 (no match)')));
  select.value='Q22'; select.handler();
  assert.match(ids.get('case-status').textContent,/Unsupported control/);
  assert.ok(report().some(cells=>cells.includes('Rank 1')&&cells.includes('Not relevant')));
  assert.deepEqual(ids.get('stress-metrics').children.map(r=>r.children.map(c=>c.textContent)),[
    ['Term overlap','1.000 → 0.750','1.000 → 1.000',3,1],
    ['BM25','1.000 → 0.750','1.000 → 1.000',3,1]]);
  assert.equal(ids.get('stress-distractors').children.length,8);
  assert.equal(ids.get('stress-rows').children.length,16);
  const stressFilter=ids.get('stress-filter');
  stressFilter.value='regressed'; stressFilter.handler();
  assert.equal(ids.get('stress-rows').children.length,6);
  assert.ok(ids.get('stress-rows').children.every(r=>r.children[6].textContent==='regressed'));
  stressFilter.value='new-unsupported'; stressFilter.handler();
  assert.equal(ids.get('stress-rows').children.length,2);
  assert.ok(ids.get('stress-rows').children.every(r=>r.children[0].textContent.includes('S07')&&
    r.children[2].textContent==='No results'&&r.children[3].textContent==='noise-shipping'&&r.children[4].textContent==='— → —'));
  stressFilter.value='all'; stressFilter.handler();
  assert.equal(ids.get('stress-rows').children.length,16);
  assert.match(ids.get('stress-status').textContent,/Showing 16 of 16 paired outcomes/);
});

test('category slices use per-slice denominators and keep unsupported controls separate',()=>{
  const queries=[
    {id:'1',category:'Mixed',text:'sign',relevant:['a','b']},
    {id:'2',category:'Sparse',text:'sign',relevant:['a']},
    {id:'3',category:'Mixed',text:'sign',relevant:[]},
    {id:'4',category:'Control',text:'xyz',relevant:[]},
    {id:'5',category:'Mixed',text:'xyz',relevant:['b']},
  ];
  const result=evaluate(docs,queries,'overlap',1);
  assert.deepEqual(result.slices,[
    {category:'Mixed',positiveCount:2,mrr:.5,recall:.25,negativeCount:1,unsupportedWithResults:1},
    {category:'Sparse',positiveCount:1,mrr:1,recall:1,negativeCount:0,unsupportedWithResults:0},
    {category:'Control',positiveCount:0,mrr:null,recall:null,negativeCount:1,unsupportedWithResults:0},
  ]);
  assert.equal(result.recall,.5);
  assert.deepEqual(evaluate(docs,[],'overlap').slices,[]);
});

test('evidence is the same as ranking and makes zero matches and missed qrels explicit',()=>{
  for(const mode of modes){
    for(const [index,query] of queries.entries()){
      const evidence=inspectQuery(documents,query,mode);
      const summary=evaluate(documents,queries,mode).rows[index];
      assert.deepEqual(evidence.returned.map(r=>r.id),summary.top);
      assert.deepEqual(new Set(evidence.missed.map(r=>r.id)),new Set(summary.missed));
      for(const entry of evidence.returned){
        assert.ok(entry.shared.length);
        assert.ok(entry.score>0);
        assert.equal(entry.relevant,query.relevant.includes(entry.id));
      }
    }
  }
  assert.deepEqual(scoreDocuments(docs,'BACK in back','overlap')[0],{id:'a',score:2,shared:['back','in']});
  assert.deepEqual(inspectQuery(docs,{text:'unmatched',relevant:['a']},'bm25'),
    {returned:[],missed:[{id:'a',score:0,shared:[]}]});
  assert.equal(inspectQuery(docs,{text:'sign',relevant:['b']},'bm25',1).missed[0].score,
    scoreDocuments(docs,'sign','bm25')[1].score);
});

test('held-out policy distinguishes false positives, false negatives and wrong accepted results',async()=>{
  const {evaluateRejection,policy}=await import('./rejection.mjs');
  const queries=[
    {id:'1',text:'sign back',relevant:[]},
    {id:'2',text:'sign',relevant:['a']},
    {id:'3',text:'sign back',relevant:['b']},
    {id:'4',text:'sign back',relevant:['a']},
    {id:'5',text:'mismatch',relevant:[]}
  ];
  const result=evaluateRejection(docs,queries);
  assert.ok(Object.isFrozen(policy));
  assert.equal(result.policy.minSharedTerms,2);
  assert.deepEqual([result.unsupportedFalsePositives,result.supportedFalseNegatives,result.supportedWrongAccepted],[1,1,1]);
  assert.deepEqual(result.rows.map(r=>r.accepted),[true,false,true,true,false]);
  assert.equal(result.rows[4].topId,null);
});

test('paired corpus expansion stress fixture remains separate from the baseline',async()=>{
  const {compareStress,stressQueries,distractors}=await import('./stress.mjs');
  assert.equal(new Set([...documents,...distractors].map(d=>d.id)).size,20);
  assert.equal(stressQueries.length,8);
  assert.ok(stressQueries.every(q=>q.relevant.every(id=>documents.some(d=>d.id===id))));
  const output=compareStress();
  assert.deepEqual(output,compareStress());
  const expected={
    overlap:['S04','S05','S06'],
    bm25:['S02','S04','S06'],
  };
  for(const mode of modes){
    const r=output.results[mode];
    assert.deepEqual(r.baseline,{mrr:1,recall:1,unsupportedWithResults:1});
    assert.deepEqual(r.candidate,{mrr:.75,recall:1,unsupportedWithResults:2});
    assert.equal(r.supportedRegressions,3);
    assert.equal(r.newUnsupportedResults,1);
    assert.deepEqual(r.pairs.filter(p=>p.status==='regressed').map(p=>p.id),expected[mode]);
    assert.deepEqual(r.pairs.find(p=>p.id==='S07'),{
      id:'S07',status:'new unsupported result',baselineTop:[],candidateTop:['noise-shipping'],
      baselineRR:null,candidateRR:null,baselineRecall:null,candidateRecall:null
    });
    assert.ok(r.pairs.filter(p=>expected[mode].includes(p.id)).every(p=>p.baselineRR===1&&p.candidateRR===.5));
  }
  const cli=spawnSync(process.execPath,[fileURLToPath(new URL('./cli.mjs',import.meta.url)),'--stress'],{encoding:'utf8'});
  assert.equal(cli.status,0);
  assert.deepEqual(JSON.parse(cli.stdout),output);
  const standard=JSON.parse(spawnSync(process.execPath,[fileURLToPath(new URL('./cli.mjs',import.meta.url))],{encoding:'utf8'}).stdout);
  assert.equal(standard.cutoff,5);
  assert.deepEqual(standard.results.bm25,evaluate(documents,queries,'bm25'));
  assert.equal(standard.holdout.version,holdoutVersion);
});
