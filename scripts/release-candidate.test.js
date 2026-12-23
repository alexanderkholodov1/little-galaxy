import {expect,it} from 'vitest';
import {compareTags,validateReleaseTag} from './release-version.js';
it('keeps the old release-candidate tags valid and ordered below the releases that follow them',()=>{
 const rc='v1.0.0-alpha.10.0-rc1';expect(validateReleaseTag(rc)).toBe(rc);
 expect(compareTags(rc,'v1.0.0-alpha.9.99')).toBeGreaterThan(0);
 expect(compareTags(rc,'v1.0.0-alpha.10.0-rc2')).toBeLessThan(0);
 expect(compareTags('v1.0.0-alpha.10.0-rc3','v1.1.0')).toBeLessThan(0);
});
