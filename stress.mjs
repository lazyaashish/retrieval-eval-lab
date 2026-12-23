// Original fictional evaluation fixture; no real users or documents.
import {documents} from './corpus.mjs';
import {evaluate,modes} from './evaluate.mjs';

export const stressVersion = 'corpus-distractors-v1';
export const stressQueries = [
  ['S01','invoice download for paid subscription',['invoice']],
  ['S02','restore an archived card',['archive']],
  ['S03','export board titles as CSV',['export']],
  ['S04','grant editor access to member',['roles']],
  ['S05','reset password link expires',['password']],
  ['S06','turn off notifications in a workspace',['alerts']],
  ['S07','tracking delivery package',[]],
  ['S08','refund airline ticket booking',[]],
].map(([id,text,relevant])=>({id,text,relevant,category: 'Stress'}));

// Non-answering pages intentionally use similar vocabulary, e.g. release
// notes describe changed labels but do not supply the requested procedure.
export const distractors = [
  ['noise-invoice','Invoice download incident','The paid subscription invoice download banner was renamed in the release notes.'],
  ['noise-archive','Archived card restore icon','The restore archived card icon changed color in our design preview.'],
  ['noise-export','CSV export board titles','CSV export board titles appear in the marketing mockup. This is a design announcement.'],
  ['noise-roles','Grant editor access','The grant editor access button text will be translated. No instructions are provided here.'],
  ['noise-password','Reset password link','The reset password link expires text was resized in the accessibility review.'],
  ['noise-alerts','Turn off workspace notifications','The turn off notifications label appears in a screenshot of marketing assets.'],
  ['noise-shipping','Tracking delivery package','This phrase is an example search term used in the fictional product search UI, not a tracking service.'],
  ['noise-ticket','Refund airline ticket booking','This is placeholder text for a search mockup, not an airline refund service.'],
].map(([id,title,body])=>({id,title,body}));

export function compareStress(cutoff=5) {
  const candidate=[...documents,...distractors];
  return {
    version:stressVersion, cutoff,
    baselineDocuments:documents.length,
    candidateDocuments:candidate.length,
    results:Object.fromEntries(modes.map(mode=>{
      const baseline=evaluate(documents,stressQueries,mode,cutoff);
      const expanded=evaluate(candidate,stressQueries,mode,cutoff);
      const pairs=baseline.rows.map((a,i)=>{
        const b=expanded.rows[i];
        if(a.id!==b.id)throw new Error('Unpaired stress query');
        const status=a.rr===null
          ? (a.top.length===0&&b.top.length>0?'new unsupported result':'control')
          : (b.rr<a.rr||b.recall<a.recall?'regressed':b.rr>a.rr||b.recall>a.recall?'improved':'unchanged');
        return {id:a.id,status,baselineTop:a.top,candidateTop:b.top,
          baselineRR:a.rr,candidateRR:b.rr,baselineRecall:a.recall,candidateRecall:b.recall};
      });
      return [mode,{
        baseline:{mrr:baseline.mrr,recall:baseline.recall,unsupportedWithResults:baseline.unsupportedWithResults},
        candidate:{mrr:expanded.mrr,recall:expanded.recall,unsupportedWithResults:expanded.unsupportedWithResults},
        supportedRegressions:pairs.filter(p=>p.status==='regressed').length,
        newUnsupportedResults:pairs.filter(p=>p.status==='new unsupported result').length,pairs}];
    }))
  };
}
