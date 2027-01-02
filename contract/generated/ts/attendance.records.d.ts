// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请改 schema 并重跑 `npm run codegen`（红线 #6：契约即承重墙）。

export interface AttendanceRecords {
  /** 实际覆盖的范围。空对象表示来源默认范围，不能推定为当前学期。 */
  scope: AttendanceRecordsScope;
  /** 操作流水。缺失表示此次没有提供此类数据。 */
  events?: AttendanceRecordsEvents;
  /** 校方判定。缺失表示此次没有提供此类数据。 */
  results?: AttendanceRecordsResults;
  /** 同一查询的续页游标。缺失表示没有可用游标，不保证完整。 */
  nextCursor?: string;
}

export interface AttendanceRecordsScope {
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

export interface AttendanceRecordsEvents {
  /** 当前返回内容对所述范围的覆盖程度。部分或未知时，空表不能证明没有记录。 */
  coverage: "complete" | "partial" | "unknown";
  /** 当前范围内的操作流水，可为空。 */
  items: AttendanceRecordsEventsItems[];
}

export interface AttendanceRecordsResults {
  /** 当前返回内容对所述范围的覆盖程度。部分或未知时，空表不能证明没有记录。 */
  coverage: "complete" | "partial" | "unknown";
  /** 当前范围内的校方判定，可为空。 */
  items: AttendanceRecordsResultsItems[];
}

export interface AttendanceRecordsEventsItems {
  /** 来源记录标识。缺失时不由时间或课名拼接。 */
  id?: string;
  /** 校内课程标识。缺失时不可用同名课程推断。 */
  courseId?: string;
  /** 课程原名。缺失时来源未提供。 */
  courseName?: string;
  /** 校内教学班标识。缺失时不可按课程合班。 */
  teachingClassId?: string;
  /** 教学班原名。缺失时来源未提供。 */
  teachingClassName?: string;
  /** 来源活动引用。缺失时不推断操作与判定的关联。 */
  activityId?: string;
  /** 活动名称。缺失时来源未提供。 */
  activityName?: string;
  /** 课次引用。缺失时不得仅凭时间合并记录。 */
  lessonRef?: string;
  /** 教室或登记点名称。缺失时省略，不传定位坐标。 */
  location?: string;
  /** 来源状态原文。缺失时仅展示已知语义。 */
  rawLabel?: string;
  /** 实际操作时刻。缺少时区依据时仅保留时间原文。 */
  occurredAt?: string;
  /** 来源的本地时间原文。缺失时不补造时间。 */
  timeText?: string;
  /** 登记动作。缺失时来源未区分。 */
  action?: "checkIn" | "checkOut" | "other" | "unknown";
  /** 来源明确的采集方式或活动要求。缺失时不推断。 */
  method?: "card" | "qr" | "gesture" | "position" | "teacher" | "other" | "unknown";
  /** 签到方式原名。缺失时仅用分类。 */
  methodLabel?: string;
  /** 来源对本次操作的处理结果。缺失时未报告。 */
  receipt?: "accepted" | "rejected" | "unknown";
  /** 流水是否被来源匹配为有效。缺失时未知，不代表已关联到某门课。 */
  matched?: boolean;
}

export interface AttendanceRecordsResultsItems {
  /** 来源记录标识。缺失时不由时间或课名拼接。 */
  id?: string;
  /** 校内课程标识。缺失时不可用同名课程推断。 */
  courseId?: string;
  /** 课程原名。缺失时来源未提供。 */
  courseName?: string;
  /** 校内教学班标识。缺失时不可按课程合班。 */
  teachingClassId?: string;
  /** 教学班原名。缺失时来源未提供。 */
  teachingClassName?: string;
  /** 来源活动引用。缺失时不推断操作与判定的关联。 */
  activityId?: string;
  /** 活动名称。缺失时来源未提供。 */
  activityName?: string;
  /** 课次引用。缺失时不得仅凭时间合并记录。 */
  lessonRef?: string;
  /** 教室或登记点名称。缺失时省略，不传定位坐标。 */
  location?: string;
  /** 来源状态原文。缺失时仅展示已知语义。 */
  rawLabel?: string;
  /** 来源明确的采集方式或活动要求。缺失时不推断。 */
  method?: "card" | "qr" | "gesture" | "position" | "teacher" | "other" | "unknown";
  /** 签到方式原名。缺失时仅用分类。 */
  methodLabel?: string;
  /** 学校本地考勤日。缺失时不推断日期。 */
  date?: string;
  /** 起始节次。缺失时未知。 */
  startPeriod?: number;
  /** 结束节次（含）。缺失时未知。 */
  endPeriod?: number;
  /** 学校本地开始时间 HH:mm。缺失时不补零点。 */
  startTime?: string;
  /** 学校本地结束时间 HH:mm。缺失时未知。 */
  endTime?: string;
  /** 任课教师名。缺失时未知。 */
  teacher?: string;
  /** 判定粒度，不能用节次跨度折算次数。 */
  unit: "activity" | "lesson" | "period" | "day";
  /** 签到状态或出勤判定。未签不等于缺勤。 */
  kind: "sign" | "attendance";
  /** 校方明确给出的结果。只有迟到与早退可并存。 */
  outcomes: ("signed" | "unsigned" | "proxySigned" | "expired" | "other" | "unknown" | "normal" | "late" | "earlyLeave" | "absent" | "leave" | "pending" | "notRequired")[];
  /** 校方是否明确计入考勤。缺失时未知。 */
  counting?: "included" | "excluded" | "unknown";
  /** 计入或排除原因。缺失时未知。 */
  countingReason?: string;
  /** 假别原文。缺失时不细分。 */
  leaveType?: string;
  /** 来源标注的提交时刻。缺失时不得以活动开始时间替代。 */
  submittedAt?: string;
  /** 复核状态原文。缺失时不推定可申诉。 */
  appealStatus?: string;
  /** 来源标明的最后更新时间。缺失时不以本地抓取时间代替。 */
  updatedAt?: string;
}
