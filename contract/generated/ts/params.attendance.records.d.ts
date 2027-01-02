// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请改 schema 并重跑 `npm run codegen`（红线 #6：契约即承重墙）。

export interface ParamsAttendanceRecords {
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
  /** 原查询的续页游标。缺省取首页。 */
  cursor?: string;
}
