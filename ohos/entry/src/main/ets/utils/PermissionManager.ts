
import abilityAccessCtrl, { Permissions } from '@ohos.abilityAccessCtrl';
import bundleManager from '@ohos.bundle.bundleManager';
import common from '@ohos.app.ability.common';
import Logger from './Logger';

export class PermissionManager {
  async requestPermissions(context: common.UIAbilityContext, permissions: Array<Permissions>): Promise<boolean> {
    const atManager = abilityAccessCtrl.createAtManager();
    try {
      const grantStatus = await atManager.requestPermissionsFromUser(context, permissions);
      const isGranted = grantStatus.authResults.every(status => status === 0);
      Logger.info('PERM', `Grant Status: ${isGranted}`);
      return isGranted;
    } catch (err) {
      Logger.error('PERM', `Request failed: ${JSON.stringify(err)}`);
      return false;
    }
  }
}
export default new PermissionManager();
