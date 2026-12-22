import assert from 'node:assert/strict';
import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {documents,queries} from './corpus.mjs';
import {evaluate,rank,modes} from './evaluate.mjs';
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
