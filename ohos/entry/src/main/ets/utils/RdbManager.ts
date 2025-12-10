
import relationalStore from '@ohos.data.relationalStore';
import { ValuesBucket } from '@ohos.data.ValuesBucket';
import common from '@ohos.app.ability.common';
import Logger from './Logger';

const STORE_CONFIG = {
  name: 'SkyGuardian.db',
  securityLevel: relationalStore.SecurityLevel.S1
};

const SQL_CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS flight_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp INTEGER NOT NULL,
    drone_id TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    altitude REAL,
    event_type TEXT,
    sync_status INTEGER DEFAULT 0
  )
`;

export class RdbManager {
  private rdbStore: relationalStore.RdbStore | null = null;

  async init(context: common.Context): Promise<void> {
    try {
      this.rdbStore = await relationalStore.getRdbStore(context, STORE_CONFIG);
      await this.rdbStore.executeSql(SQL_CREATE_TABLE);
      Logger.info('RDB', 'Database initialized');
    } catch (err) {
      Logger.error('RDB', `Init failed: ${JSON.stringify(err)}`);
    }
  }

  async insertLog(log: ValuesBucket): Promise<number> {
    if (!this.rdbStore) return -1;
    try {
      // Transaction for data integrity
      this.rdbStore.beginTransaction();
      const rowId = await this.rdbStore.insert('flight_logs', log);
      this.rdbStore.commit();
      return rowId;
    } catch (err) {
      this.rdbStore.rollBack();
      Logger.error('RDB', `Insert failed: ${err}`);
      return -1;
    }
  }

  async queryLogs(page: number, pageSize: number): Promise<Array<any>> {
    if (!this.rdbStore) return [];
    const predicates = new relationalStore.RdbPredicates('flight_logs');
    predicates.orderByDesc('timestamp');
    predicates.limitAs(pageSize);
    predicates.offsetAs((page - 1) * pageSize);

    const resultSet = await this.rdbStore.query(predicates);
    const logs: Array<any> = [];
    while (resultSet.goToNextRow()) {
      logs.push({
        id: resultSet.getLong(resultSet.getColumnIndex('id')),
        timestamp: resultSet.getLong(resultSet.getColumnIndex('timestamp')),
        droneId: resultSet.getString(resultSet.getColumnIndex('drone_id')),
        event: resultSet.getString(resultSet.getColumnIndex('event_type'))
      });
    }
    resultSet.close();
    return logs;
  }
}

export default new RdbManager();