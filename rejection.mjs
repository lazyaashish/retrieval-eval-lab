import {scoreDocuments} from './evaluate.mjs?v=rejection-1';

// Fixed before authoring holdout-v1. This heuristic is deliberately uncalibrated.
export const policy = Object.freeze({version:'two-shared-terms-v1',minSharedTerms:2,ranker:'bm25'});
export function evaluateRejection(documents, queries) {
  const rows=queries.map(query=>{
    const top=scoreDocuments(documents,query.text,policy.ranker)[0];
    const hit=top?.score>0?top:null;
    const accepted=Boolean(hit&&hit.shared.length>=policy.minSharedTerms);
    const supported=query.relevant.length>0;
    const correct=accepted&&query.relevant.includes(hit.id);
    const outcome=supported
      ? accepted ? correct ? 'Supported: relevant result accepted' : 'Supported: wrong result accepted' : 'Supported: rejected'
      : accepted ? 'Unsupported: false positive' : 'Unsupported: rejected';
    return {id:query.id,supported,accepted,topId:hit?.id??null,shared:hit?.shared??[],outcome};
  });
  return {policy,supportedCount:rows.filter(r=>r.supported).length,
    unsupportedCount:rows.filter(r=>!r.supported).length,
    unsupportedFalsePositives:rows.filter(r=>!r.supported&&r.accepted).length,
    supportedFalseNegatives:rows.filter(r=>r.supported&&!r.accepted).length,
    supportedWrongAccepted:rows.filter(r=>r.outcome==='Supported: wrong result accepted').length,
    rows};
}
