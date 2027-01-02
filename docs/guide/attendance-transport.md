# 考勤与校车查询

[作者手册](index.md) · [SDK 示例](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/attendance-transport.ts) · [跨端合成样例](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/golden/attendance-transport.json) · 旧宿主导入实测

三项查询可以独立实现。只拿到校方统计时只声明 `attendance.summary`，只有签到明细时只声明 `attendance.records`。仅有校车公告或外链时用学校页。这三项实验契约已有 SDK 类型、宿主校验器和安装审查标签，尚无实际学校包和原生查询页。不要把它们加进仍需在旧宿主安装的基础包。

| 能力 | 可选入参 | 返回值 |
|---|---|---|
| [attendance.records](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.attendance.records.schema.json) | `term`、`courseId`、`teachingClassId`、`startDate`、`endDate`、`cursor` | [实际范围及流水或判定](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/attendance.records.schema.json) |
| [attendance.summary](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.attendance.summary.schema.json) | 与明细相同 | [分组指标或校方结论](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/attendance.summary.schema.json) |
| [transport.schedule](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.transport.schedule.schema.json) | `serviceDate`、`dayType`、`lineId`、`fromCampus`、`toCampus`、`fromStop`、`toStop`、`cursor` | [定时班次或间隔服务](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/transport.schedule.schema.json) |

保持 `sdkVersion = 1` 和 `schemaVersion = 1.0`。三项均只读，可缓存 300 秒，保留期 7 天，默认关闭预加载，不作为后台任务目标。三个查询的参数都拒绝未知字段，结果允许附加字段。宿主先用运行时校验器检查，再用 Dart 模型读取。类型声明无法单独表达所有跨字段约束。

## 已签、到课、计入分别回答

`scope` 只描述实际取得的范围。`{}` 表示来源默认范围，学期使用来源 ID，日期区间按学校本地日期且含首尾。来源不支持请求的筛选维度时，只能在已载入数据中筛选并标明范围，或报告查询不受支持。

学生刷卡后，学校还在核对当堂记录。这时可以返回下面的明细。

```json
{
  "scope": {"courseId":"C","teachingClassId":"A"},
  "events": {
    "coverage":"partial",
    "items":[{"activityId":"a1","timeText":"08:01","method":"card","matched":true}]
  },
  "results": {
    "coverage":"unknown",
    "items":[{"activityId":"a1","unit":"activity","kind":"attendance","outcomes":["pending"]}]
  }
}
```

- `events` 保存单次操作。明确绝对时刻时用 `occurredAt`，仅有本地时间原文时用 `timeText`。没有时间时至少保留活动名。`action` 区分签到、签退，`method` 表示方式，`receipt` 与 `matched` 分别描述受理和有效性。只按来源关联键追溯，禁止按时间就近配对。
- `results` 保存来源判定。`kind = sign` 可表达已签、未签、代签、过期，`kind = attendance` 可表达正常、迟到、早退、缺勤、请假、待判、无需考勤。两者均可返回 `other` 或 `unknown`，保留 `rawLabel`。同一结果只允许迟到和早退并存。来源只给活动要求时可在结果上保留 `method`，无需补一条虚构的操作。
- `unit` 区分活动、课次、节次、日。只有校方明确时才写 `counting`。一次点名缺席不能推为整节缺课。`unsigned` 不能转换成 `absent`。
- 两组至少返回一组，各自独立报告 `coverage`。省略表示没有提供这类数据。提供空表时只有 `complete` 能说明该范围内确实没有记录。

同一个课程的汇总可以同时包含校方百分比和本地计数。

```json
{
  "scope": {"courseId":"C","teachingClassId":"A"},
  "coverage":"partial",
  "items":[{"metrics":[
    {"kind":"attendanceRate","label":"到课率","value":85,"displayText":"85.0%","unit":"percent","origin":"reported"},
    {"kind":"unsigned","label":"本页未签","value":1,"unit":"checkIn","origin":"derived"}
  ]}]
}
```

每项指标都要有名称、单位、来源和数值或原文。`derived` 仅用于已加载记录可直接数出的项，百分比只接受学校公布的 0–100 值或原文。学时、节次、课次、签到次数之间没有通用换算。只有学校提供依据时才写 `numerator`、`denominator`、`ruleText`。分母为零时显示暂无可统计项。`warningText` 和 `examEligibility` 只能转述校方结论，可单独成组。缺失值不能填零，也不根据缺勤次数推断考试资格。

## 今天能否在本站上车

`scope` 至少有明确运营日 `serviceDate` 或通用日类型 `dayType`。`weekday` 指周一至周五，`workday` 按校方调休安排区分。定时表用 `items`，间隔表用 `windows`，两者可同时出现。下例的 00:15 是运营日的次日，图书馆没有已知上车时间。

```json
{
  "scope":{"serviceDate":"2026-09-07","timeZone":"Asia/Shanghai"},
  "coverage":"complete",
  "items":[{
    "fromStop":"甲南门","toStop":"乙北门","departureTime":"00:15","dayOffset":1,
    "stops":[
      {"name":"甲南门","time":"00:15","dayOffset":1,"timeKind":"departure","timeSource":"originDeparture"},
      {"name":"图书馆"},
      {"name":"乙北门","time":"00:55","dayOffset":1,"timeKind":"unspecified","timeSource":"station"}
    ]
  }],
  "windows":[{"directionLabel":"顺时针环线","description":"白天约 10 至 15 分钟一班"}]
}
```

- 至少给出目的校区、终点站或明确方向。双向行可拆成两条单向记录并共用 `sourceRowId`。仅有源行 ID 时不补造 `tripId`。
- 请求中的站点标识乘客要上下车的位置。结果中的 `fromStop / toStop` 描述班次端点。按 `stops` 数组顺序查找经过关系，保留重复站。所有 `dayOffset` 都相对运营日，缺省为 0，站点不继承始发偏移。
- 只有适用日期、学校时区和所选站发车时间可靠时，才据此提示下一班。保留没有时间的站，途经或到达时间不能当发车时间。明确取消的班次、日类型表和间隔服务都不能生成确定的到站承诺。
- `capacity`、`usedSeats`、`availableSeats` 分别来自校方。过期缓存不能用于承诺余座。禁止输出乘客名单、车票、签到口令、精确位置或设备标识。

## 接入与验证

[SDK 示例](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/attendance-transport.ts)中的数据完全合成。将示例用作独立的 `elecon.package.ts` 时，把仓内相对导入 `../index.js` 改为 `@elecon/sdk`。示例不会访问学校，也不提供[前台签到](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/attendance/README.md)的写操作。三项查询不属于 `query.controls` 现有目标。

在仓库根目录运行 `npm run smoke:all` 以 Ajv 校验共享样例。在 `client/` 下运行 `flutter test test/attendance_transport_contract_test.dart` 校验同一批数据的 Dart 结果、模型读取与混合包声明。

## 分页与失败

`coverage` 取 `complete / partial / unknown`。续页需保留相同查询条件，把 `nextCursor` 原样作为 `cursor` 返回。缺少续页游标不证明已取全。登录失效、无权限、读取失败按[宿主错误](sdk-and-host.md)处理，不能构造成功空表。缓存获取时间不代替 `updatedAt` 或 `reportedAt`。

字段取舍与学校差异见三校考勤和校车来源对照。这些约定中，状态组合、必要字段与百分比范围由 Schema 校验。学校实际采用的口径、是否可关联、站点时刻是否可信仍需适配器依据来源判断。
