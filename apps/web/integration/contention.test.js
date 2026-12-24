import {expect,it,vi} from 'vitest';
import {contended,takeTurns} from './contention.js';
const refused=code=>Object.assign(new Error(code),{code});
const clock=()=>{let t=0;return {now:()=>t,wait:async ms=>{t+=ms;},random:()=>.5};};
it('waits its turn when the log was busy, and returns the accepted launch',async()=>{
  const attempt=vi.fn().mockRejectedValueOnce(refused('aborted')).mockRejectedValueOnce(refused('failed-precondition')).mockResolvedValue('accepted');
  expect(await takeTurns(attempt,clock())).toBe('accepted');expect(attempt).toHaveBeenCalledTimes(3);
});
it.each(['permission-denied','resource-exhausted','unavailable'])('does not insist on %s',async code=>{
  const attempt=vi.fn().mockRejectedValue(refused(code));
  await expect(takeTurns(attempt,clock())).rejects.toThrow(code);expect(attempt).toHaveBeenCalledTimes(1);
});
it('gives up when its patience ends',async()=>{
  const c=clock(),attempt=vi.fn().mockRejectedValue(refused('aborted'));
  await expect(takeTurns(attempt,{...c,patience:5000})).rejects.toThrow('aborted');
  expect(c.now()).toBeLessThanOrEqual(5000);expect(attempt.mock.calls.length).toBeGreaterThan(3);
});
it('finds the refusal inside a wrapped error',()=>expect(contended(new Error('x',{cause:refused('aborted')}))).toBe(true));
it('takes a denial for a busy log only when the log has moved',async()=>{
  const moved=vi.fn().mockResolvedValueOnce(true).mockResolvedValue(false),attempt=vi.fn().mockRejectedValue(refused('permission-denied'));
  await expect(takeTurns(attempt,{...clock(),moved})).rejects.toThrow('permission-denied');expect(attempt).toHaveBeenCalledTimes(2);
});
