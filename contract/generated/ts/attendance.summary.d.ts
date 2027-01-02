// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请改 schema 并重跑 `npm run codegen`（红线 #6：契约即承重墙）。

export interface AttendanceSummary {
  /** 实际覆盖的范围。空对象表示来源默认范围，不能推定为当前学期。 */
  scope: AttendanceSummaryScope;
  /** 当前返回内容对所述范围的覆盖程度。部分或未知时，空表不能证明没有记录。 */
  coverage: "complete" | "partial" | "unknown";
  /** 学校标明的统计截至时刻。缺失时未知。 */
  reportedAt?: string;
  /** 当前范围的统计分组，可为空。 */
  items: AttendanceSummaryItems[];
  /** 同一查询的续页游标。缺失表示没有可用游标，不保证完整。 */
  nextCursor?: string;
}

export interface AttendanceSummaryScope {
  /** 来源学期标识。缺省沿用来源范围。 */
  term?: string;
  /** 校内课程标识。缺失时不可用同名课程推断。 */
  courseId?: string;
  /** 校内教学班标识。缺失时不可按课程合班。 */
  teachingClassId?: string;
  /** 学校本地起始日（含）。缺省不指定下界。 */
  startDate?: string;
  /** 学校本地截止日（含）。缺省不指定上界。 */
  endDate?: string;
  /** 课程原名。缺失时来源未提供。 */
  courseName?: string;
  /** 教学班原名。缺失时来源未提供。 */
  teachingClassName?: string;
  /** 来源对统计范围或周期的原始说明。缺失时不补写。 */
  label?: string;
  /** 学校时区的 IANA 名称。缺失时不得用设备时区推算绝对时刻。 */
  timeZone?: string;
}

export interface AttendanceSummaryItems {
  /** 校内课程标识。缺失时不可用同名课程推断。 */
  courseId?: string;
  /** 课程原名。缺失时来源未提供。 */
  courseName?: string;
  /** 校内教学班标识。缺失时不可按课程合班。 */
  teachingClassId?: string;
  /** 教学班原名。缺失时来源未提供。 */
  teachingClassName?: string;
  /** 统计对象或分组原名。缺失时沿用查询范围。 */
  label?: string;
  /** 有依据的指标。缺失时只有学校结论。 */
  metrics?: AttendanceSummaryItemsMetrics[];
  /** 校方预警原文。缺失不等于没有预警。 */
  warningText?: string;
  /** 校方明示的考试资格结论原文。缺失时禁止推断。 */
  examEligibility?: string;
  /** 学校公布的复核截止时刻。缺失时未知。 */
  reviewDeadline?: string;
}

export interface AttendanceSummaryItemsMetrics {
  /** 公共指标分类。来源总计不隐含应计次数。 */
  kind: "required" | "signed" | "unsigned" | "normal" | "late" | "earlyLeave" | "absent" | "leave" | "total" | "other" | "attendanceRate";
  /** 学校指标原名或明确标注统计范围的本地名称。 */
  label: string;
  /** 非负数值。百分比以 0 至 100 表示。不可解析时仅保留展示原文。 */
  value?: number;
  /** 来源的完整展示值。缺失时展示结构化数值。 */
  displayText?: string;
  /** 签到次、课次、节、学时、分钟、分数、其他、未知或百分比。 */
  unit: "checkIn" | "lesson" | "period" | "academicHour" | "minute" | "point" | "other" | "unknown" | "percent";
  /** 学校公布或适配器基于已载入记录直接计数。 */
  origin: "reported" | "derived";
  /** 校方明确给出的分子。缺失时未知。 */
  numerator?: number;
  /** 校方明确给出的分母。零表示没有可统计项，缺失时未知。 */
  denominator?: number;
  /** 指标适用范围、计入或折算规则原文。缺失时不推导。 */
  ruleText?: string;
}
