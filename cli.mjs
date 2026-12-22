import {holdout,holdoutVersion} from './holdout.mjs';
import {evaluateRejection} from './rejection.mjs';
import {documents,queries} from './corpus.mjs';
import {evaluate,modes} from './evaluate.mjs';
console.log(JSON.stringify({source:'fictional synthetic fixtures',cutoff:5,
  holdout:{version:holdoutVersion,...evaluateRejection(documents,holdout)},
  results:Object.fromEntries(modes.map(mode=>[mode,evaluate(documents,queries,mode)]))},null,2));
