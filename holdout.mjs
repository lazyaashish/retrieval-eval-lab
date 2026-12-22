// Frozen holdout-v1 fixture: new synthetic queries over the same fictional corpus.
// No policy settings were selected after observing these outcomes.
export const holdoutVersion='holdout-v1';
export const holdout=Object.freeze([
  ['Which card details are included when I export as CSV?',['export']],
  ['Can an editor remove members from a workspace?',['roles']],
  ['Where do I find a paid subscription invoice?',['invoice']],
  ['How do I stash a login backup token?',['mfa']],
  ['Can I recover a card that was permanently deleted?',['archive']],
  ['Can I edit an offline board while travelling?',['offline']],
  ['Send a birthday invitation from my calendar',[]],
  ['Do you accept cash at the airport? ',[]],
  ['Set up a recurring email notification for flight delays',[]],
  ['Export a board assembly parts list for manufacturing',[]],
].map(([text,relevant],i)=>Object.freeze({id:'H'+String(i+1).padStart(2,'0'),text:text.trim(),relevant:Object.freeze(relevant)})));
