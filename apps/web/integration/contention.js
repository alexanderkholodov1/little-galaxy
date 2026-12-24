// Every launch in a galaxy adds one entry to the same log, so when many people launch at the same moment the database
// accepts them one after another and refuses the rest. Such a refusal saved nothing: it waits its turn and tries again.
const CONTENDED = /^(firestore\/)?(aborted|failed-precondition|already-exists)$/iu;
export const contended = error => {
  for(let cause = error, k = 0; cause && k < 5; cause = cause.cause, k++) if(CONTENDED.test(cause.code || '')) return true;
  return false;
};
// The rules compare a launch with the log as it is now: if someone else's arrived in between, they answer "permission
// denied", like a real denial. Only the log can tell them apart: `moved` says whether it has advanced since last asked.
const DOUBTFUL = /permission.denied|insufficient permissions|Missing log page/iu;
const doubtful = error => {
  for(let cause = error, k = 0; cause && k < 5; cause = cause.cause, k++) if(DOUBTFUL.test(`${cause.code || ''} ${cause.message || ''}`)) return true;
  return false;
};
/** Runs `attempt` until it is accepted, it fails for another reason, or `patience` ms have gone by. The waits grow and are
 *  random, so people who collided once do not collide again. */
export async function takeTurns(attempt, {moved = async () => false, patience = 60000, first = 250, longest = 8000, random = Math.random,
  now = () => performance.now(), wait = ms => new Promise(done => setTimeout(done, ms))} = {}){
  const end = now() + patience;
  for(let k = 0;; k++){
    try{ return await attempt(); }
    catch(error){
      const pause = Math.min(longest, first*2**k)*(0.5 + random());
      if(now() + pause > end || !(contended(error) || (doubtful(error) && await moved().catch(() => false)))) throw error;
      await wait(pause);
    }
  }
}
