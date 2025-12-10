import errorManager from '@ohos.app.ability.errorManager';
import Logger from './Logger';

export default class GlobalErrorHandler {
  static init() {
    let observer: errorManager.ErrorObserver = {
      onUnhandledException(errMsg) {
        Logger.error('CRASH', errMsg);
      }
    };
    try {
      errorManager.on('error', observer);
    } catch (paramError) {
      Logger.error('CRASH', 'Failed to register error observer');
    }
  }
}