const tokenize = value => value.toLowerCase().match(/[a-z0-9]+/g) ?? [];
export const modes = ['overlap','bm25'];
export function scoreDocuments(documents, query, mode) {
  if (!modes.includes(mode)) throw new Error('Unknown retrieval mode');
  const terms = [...new Set(tokenize(query))];
  const collection = documents.map(doc => ({id:doc.id, tokens:tokenize(doc.title+' '+doc.body)}));
  if (!collection.length) return [];
  const avg = collection.reduce((n,d)=>n+d.tokens.length,0)/collection.length || 1;
  const df = terms.map(t=>collection.filter(d=>d.tokens.includes(t)).length);
  return collection.map(d=>{
    const shared=[];
    const score=terms.reduce((total,t,i)=>{
      const tf=d.tokens.filter(token=>token===t).length;
      if (!tf) return total;
      shared.push(t);
      if (mode==='overlap') return total+1;
      const k1=1.2,b=0.75;
      const idf=Math.log(1+(collection.length-df[i]+.5)/(df[i]+.5));
      return total+idf*tf*(k1+1)/(tf+k1*(1-b+b*d.tokens.length/avg));
    },0);
    return {id:d.id,score,shared};
  }).sort((a,b)=>b.score-a.score||(a.id<b.id?-1:a.id>b.id?1:0));
}
export function rank(documents, query, mode) {
  return scoreDocuments(documents,query,mode).filter(d=>d.score>0).map(d=>d.id);
}

export function inspectQuery(documents, query, mode, k=5) {
  const relevant=new Set(query.relevant);
  const scored=scoreDocuments(documents,query.text,mode);
  const returned=scored.filter(d=>d.score>0).slice(0,k);
  const returnedIds=new Set(returned.map(d=>d.id));
  return {returned:returned.map(d=>({...d,relevant:relevant.has(d.id)})),
    missed:scored.filter(d=>relevant.has(d.id)&&!returnedIds.has(d.id))};
}
export function evaluate(documents, queries, mode, k=5) {
  if (!Number.isInteger(k)||k<=0) throw new Error('Cutoff must be a positive integer');
  const ids=new Set(documents.map(d=>d.id));
  if (ids.size!==documents.length) throw new Error('Duplicate document ID');
  const seen=new Set();
  const rows=queries.map(q=>{
    if (seen.has(q.id)) throw new Error('Duplicate query ID');
    seen.add(q.id);
    if (!Array.isArray(q.relevant) || q.relevant.some(id=>!ids.has(id))) throw new Error('Invalid relevance judgments');
    const relevant=[...new Set(q.relevant)];
    const top=rank(documents,q.text,mode).slice(0,k);
    const first=top.findIndex(id=>relevant.includes(id));
    const missed=relevant.filter(id=>!top.includes(id));
    return {id:q.id,top,relevant,missed,rr:relevant.length?(first===-1?0:1/(first+1)):null,
      recall:relevant.length?(relevant.length-missed.length)/relevant.length:null};
  });
  const byCategory=new Map();
  for (const [index,query] of queries.entries()) {
    if (!byCategory.has(query.category)) byCategory.set(query.category,[]);
    byCategory.get(query.category).push(rows[index]);
  }
  const slices=[...byCategory].map(([category,group])=>({category:category ?? 'Uncategorized',...summarize(group)}));
  return {...summarize(rows),slices,rows};
}
function summarize(rows) {
  const positives=rows.filter(r=>r.relevant.length);
  const negatives=rows.filter(r=>!r.relevant.length);
  const average=key=>positives.length?positives.reduce((n,r)=>n+r[key],0)/positives.length:null;
  return {mrr:average('rr'),recall:average('recall'),positiveCount:positives.length,negativeCount:negatives.length,
    unsupportedWithResults:negatives.filter(r=>r.top.length>0).length};
}
