// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请改 schema 并重跑 `npm run codegen`（红线 #6：契约即承重墙）。

export interface TransportSchedule {
  /** 实际适用条件。通用表不得回填请求中的具体日期。 */
  scope: TransportScheduleScope;
  /** 当前返回内容对所述范围的覆盖程度。部分或未知时，空表不能证明没有记录。 */
  coverage: "complete" | "partial" | "unknown";
  /** 计划班次。缺失时仅提供间隔服务。 */
  items?: TransportScheduleItems[];
  /** 按间隔发车的服务。缺失时仅提供定时班次。 */
  windows?: TransportScheduleWindows[];
  /** 来源临时调整或适用条件说明。缺失时不推定运行正常。 */
  notice?: string;
  /** 来源标明的最后更新时间。缺失时不以本地抓取时间代替。 */
  updatedAt?: string;
  /** 同一查询的续页游标。缺失表示没有可用游标，不保证完整。 */
  nextCursor?: string;
}

export interface TransportScheduleScope {
  /** 已确认的学校本地运营日。缺失时不宣称某日开行。 */
  serviceDate?: string;
  /** 适用日类型。缺失时仅按明确运营日解释。 */
  dayType?: "weekday" | "weekend" | "workday" | "holiday" | "other";
  /** 来源适用条件原文，如寒假工作日。缺失时不推断调休规则。 */
  label?: string;
  /** 学校时区的 IANA 名称。缺失时不得用设备时区推算绝对时刻。 */
  timeZone?: string;
}

export interface TransportScheduleItems {
  /** 来源线路标识。缺失时不按同名线路合并。 */
  lineId?: string;
  /** 始发校区名称。缺失时未知。 */
  fromCampus?: string;
  /** 目的校区名称。缺失时未知。 */
  toCampus?: string;
  /** 始发站名。缺失时未知。 */
  fromStop?: string;
  /** 终点站名。缺失时未知。 */
  toStop?: string;
  /** 线路原名。缺失时展示已知方向。 */
  lineName?: string;
  /** 方向原文，如顺时针环线。缺失时由明确终点表示。 */
  directionLabel?: string;
  /** 原表行标识。双向行可共用，不是班次唯一键。 */
  sourceRowId?: string;
  /** 乘车限制、预约或票务说明。缺失时未知。 */
  boardingHint?: string;
  /** 学校补充说明。缺失时省略。 */
  remark?: string;
  /** 来源班次标识。缺失时不拼造。 */
  tripId?: string;
  /** 始发站本地发车时间 HH:mm。 */
  departureTime: string;
  /** 相对运营日的自然日偏移，次日为 1。缺省为当日。 */
  dayOffset?: number;
  /** 学校标注的运行状态。缺失时未知。 */
  status?: "scheduled" | "changed" | "cancelled" | "unknown";
  /** 有序站表。缺失时仅使用明确的起终点。 */
  stops?: TransportScheduleItemsStops[];
  /** 站表完整性。缺失时未知。 */
  stopCoverage?: "complete" | "partial" | "unknown";
  /** 来源公布的座位容量。缺失时未知。 */
  capacity?: number;
  /** 来源公布的已用座位。缺失时未知。 */
  usedSeats?: number;
  /** 来源公布的剩余座位。缺失时不补算。 */
  availableSeats?: number;
}

export interface TransportScheduleWindows {
  /** 来源线路标识。缺失时不按同名线路合并。 */
  lineId?: string;
  /** 始发校区名称。缺失时未知。 */
  fromCampus?: string;
  /** 目的校区名称。缺失时未知。 */
  toCampus?: string;
  /** 始发站名。缺失时未知。 */
  fromStop?: string;
  /** 终点站名。缺失时未知。 */
  toStop?: string;
  /** 线路原名。缺失时展示已知方向。 */
  lineName?: string;
  /** 方向原文，如顺时针环线。缺失时由明确终点表示。 */
  directionLabel?: string;
  /** 原表行标识。双向行可共用，不是班次唯一键。 */
  sourceRowId?: string;
  /** 乘车限制、预约或票务说明。缺失时未知。 */
  boardingHint?: string;
  /** 学校补充说明。缺失时省略。 */
  remark?: string;
  /** 间隔或滚动发车原文。 */
  description: string;
  /** 服务开始时间 HH:mm。缺失时未知。 */
  startTime?: string;
  /** 服务结束时间 HH:mm。缺失时未知。 */
  endTime?: string;
  /** 结束日相对运营日的偏移。缺省为当日。 */
  endDayOffset?: number;
  /** 最短发车间隔（分钟）。缺失时未知。 */
  minIntervalMinutes?: number;
  /** 最长发车间隔（分钟）。缺失时未知。 */
  maxIntervalMinutes?: number;
}

export interface TransportScheduleItemsStops {
  /** 站名。 */
  name: string;
  /** 来源站点标识。缺失时未知。 */
  stopId?: string;
  /** 所在校区。缺失时未知。 */
  campus?: string;
  /** 本站本地时间 HH:mm。缺失时不得以始发时间代替。 */
  time?: string;
  /** 相对运营日的自然日偏移，次日为 1。缺省为当日。 */
  dayOffset?: number;
  /** 本站到达、发车或含义未标明。缺省视为含义未标明。 */
  timeKind?: "arrival" | "departure" | "unspecified";
  /** 始发时刻或站表。缺失时未知。 */
  timeSource?: "originDeparture" | "station";
  /** 乘车地点等来源说明。缺失时省略。 */
  remark?: string;
}
