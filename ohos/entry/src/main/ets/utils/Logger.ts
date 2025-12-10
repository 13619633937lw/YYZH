
import hilog from '@ohos.hilog';

const DOMAIN = 0xFF00;
const PREFIX = 'SkyGuardian';

export default class Logger {
  static debug(tag: string, msg: string) {
    hilog.debug(DOMAIN, PREFIX, `[${tag}] ${msg}`);
  }
  static info(tag: string, msg: string) {
    hilog.info(DOMAIN, PREFIX, `[${tag}] ${msg}`);
  }
  static warn(tag: string, msg: string) {
    hilog.warn(DOMAIN, PREFIX, `[${tag}] ${msg}`);
  }
  static error(tag: string, msg: string) {
    hilog.error(DOMAIN, PREFIX, `[${tag}] ${msg}`);
  }
}
