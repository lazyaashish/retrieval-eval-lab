import {documents,queries} from './corpus.mjs';
import {evaluate,modes} from './evaluate.mjs';
console.log(JSON.stringify({source:'fictional synthetic fixtures',cutoff:5,
  results:Object.fromEntries(modes.map(mode=>[mode,evaluate(documents,queries,mode)]))},null,2));
