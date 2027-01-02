// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsTransportSchedule {
  /** 学校本地运营日。缺省使用来源默认表。 */
  serviceDate?: string;
  /** 可选日类型。缺省不限定。 */
  dayType?: "weekday" | "weekend" | "workday" | "holiday" | "other";
  /** 来源线路标识。缺失时不按同名线路合并。 */
  lineId?: string;
  /** 可选出发校区。缺省不限。 */
  fromCampus?: string;
  /** 可选目的校区。缺省不限。 */
  toCampus?: string;
  /** 可选上车站。缺省不限。 */
  fromStop?: string;
  /** 可选下车站。缺省不限。 */
  toStop?: string;
  /** 原查询的续页游标。缺省取首页。 */
  cursor?: string;
}
