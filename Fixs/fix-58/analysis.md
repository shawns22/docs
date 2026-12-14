# fix-58 · Group 变量显示差异分析

## 截图对照

| 观察项 | 图一 · 一期 Field0 | 图二 · 当前导入样例 | 图三 · 当前手工添加 Field36 |
|---|---|---|---|
| 结构 | Group 父行展开后显示位号 | 可见行均为顶层 BoolField，底部计数 32 | Group 父行可展开，底部根计数 1 |
| 报文与位号 | 父行为 [80H]Block1，子行为 0、1、2… | 可见行重复显示 Block1，缺少位号 | 父行为 Block1，子行已有位号 |
| 父值 | 0XFFFDEFEF | 无可见父行 | 父行 1.00，右侧参数也为 1.00 |
| 子值 | 1.0 / 0.0，BoolField16 为「/」 | 1.00 / 0.00，BoolField16 显示以 1.7976931348623157 开头的长数 | 1.00 / 0.00，位 5、10 的「/」有红框 |
| 字段可读性 | 可见字段名完整 | 极大数被单元格截断 | 多个较长字段名被省略 |

图三是另一字段的操作样例，无法逐位比对图一的期望值。小数位数差异主要影响观感。父子关系、缺失的位号和「/」语义直接影响规则阅读与编辑。「/」与图二长数的对应来自同名子位的图像对照，原始 XML、完整数值及匹配结果仍待取证。

## 源码链路

- 后端模板导入的 DataDiagnosticsXmlParser.parseSourceField 保留嵌套 fieldInfos，将 expectValue 解析成 Double。TemplateImportService.normalizeImportFields 调用 collectAssertOrLeafFields，只把叶子交给后续匹配，函数本身没有 Keyword 判断，注释则写的是一期 AssertOr 兼容。若这些叶子各自匹配到 ICD 叶子，appendReferenceSubtree 只能以各叶子分别建引用，原 XML 父级与父值已经离开写入链路。若匹配的是一个 ICD 父字段，该方法仍可按 IcdReferenceSubtree 建树，并对本次展开的引用赋同一个来源期望值。实际样本属于哪种匹配和运行分支需用 XML 核对。
- 前端 TemplateAddVariableDialog.vue 调用 utils/variableReferenceTree.mjs 的 createReferenceSubtree，从未筛选的 ICD 树展开，通过 parentRefKey 挂子行并以同一期望值初始化整棵树。TemplateConditionProperties.vue 用 visibleReferences 渲染，用 rootReferences 数根，子行显示 bitOffsetStart，根行主要显示 blockName。渲染树依据引用实例父键，按同名报文或共同 ICD 父字段自动聚合会误合并独立引用。
- TemplateConditionProperties.vue 将有效数值格式化为两位小数。editorSession.mjs 的 expectedNumber 拒绝「/」，组件会留下非法输入草稿，因此红框中的「/」不能作为已保存的忽略位证据。右侧期望值参数显式提交会调用 broadcastExpectedValue 批量覆写引用。后端 VariableReferenceTreeAssembler 对树根父行从参数取期望值，保存后看到 1.00 有对应的实现路径。只改格式会继续把参数值显示为 Group 父值。
- 图二数值外观与 Double.MAX_VALUE 一致，截图只能确认其前缀。需要确认 XML 原文、解析所得数值、持久化读回、发布及执行层的判断，才可确认该标记的适用范围。禁止根据截图直接对全类型极大值做替换，也不能把忽略位当作 0。

## 实施方向

1. 采集一期 XML、同版 ICD、导入预览匹配、保存后的引用及发布快照。确认父值是在 XML 明存还是由子位生成，同时验证位序、位宽、报文标识来源、忽略位与掩码的关系。特别核对图一位 16 与父值 0XFFFDEFEF 的关系。此样本不足以定义所有 Group 的计算规则。
2. 保留导入时的来源树身份及父值信息，复用已有引用树或引入单独的展示元数据。若采用现有引用树，先验证保存侧对完整 ICD 子树的校验与一期部分子位选择是否兼容，并验证运行侧不会把父行作为额外参与判读的变量。以稳定字段及引用实例身份匹配。旧规则优先利用可信来源恢复，无法可靠确认的记录保留当前引用并报告原因，重复执行兼容流程应无副作用。
3. 明确忽略状态的持久化与运行契约后，统一手工新增、导入、重绑、补齐、编辑、保存和重开。补充父值与参数的显示规则，确认批量参数提交对既有逐位值的影响。普通数值字段和未选中的独立叶子纳入回归。

## 实施后验证

- 前端仓库执行 npm run build，期望退出码为 0。执行 node --test src/renderer/src/pages/template/utils/editorSession.test.mjs，期望既有数值校验全部通过，并以新增定向用例覆盖 Group 的「/」保存与重新加载。
- 后端仓库执行 mvn -pl flight-platform-app -am -Dtest=UserContextTemplateImportTest -Dsurefire.failIfNoSpecifiedTests=false test，期望 BUILD SUCCESS。为来源树、独立叶子、忽略值和运行输入补定向断言。
- 执行 Issue 的实机与实库验收。对照一期 XML、导入请求、引用及发布快照、Electron 回显和 Keyword 执行结果，确认显示修正后的数据仍按预期判读。

本次依据三张截图和当前源码完成分析，尚无一期原始 XML、同版 ICD 或本次实机及实库记录。

## 二次导入反馈与本次改动

复测截图显示 BoolField16 已回显「/」，但仍计 32 个根。后端导入转换现在在原 XML 明确嵌套、父字段唯一匹配为 Group、且已匹配的直接子字段与当前 ICD 定义完整一致时，将已有子引用挂到一个父引用下。逐位期望值仍来自原有匹配结果。匹配不完整、含独立叶子或存在歧义时，相关叶子沿用原有导入处理。该改动随更新后的后端重新导入生效。

一期父十六进制值和旧扁平版本恢复仍待确认。需要用现场原始 XML 和所选 ICD 重新导入并核对根计数为 1、子位数为 32，以及展开后的位序和逐位期望值。

## abbb.xml 样本核对

原规则的 Field0 类型是 bit32，上一版只识别 group 前缀，会跳过该父行。现已兼容 bit8/16/32/64 和 group8/16/32/64。用测试数据目录的《数据判读测试专用ICD-260323-V1.xml》离线核对，报文 128 下只有一个匹配的 Field0，32 个子字段的 ID 和位号均与规则 XML 对应。

原始 XML 中父值为 1.0。位 4、12 无 expectValue，位 16 的原值为 1.7976931348623157E308。按位号直接把值为 1 的子位合成得到 0XFFFEEFEF，与一期截图的 0XFFFDEFEF 不同。保留已有父值显示，待核实一期界面的编码方式。

## 忽略子位的输入、保存和执行

用户确认一期中，子位输入反斜杠、正斜杠或单独的连字符都会规范化为「/」，表示该子位不参与判读。对现有忽略位，进入编辑态时也应显示「/」。对尚未标记的子位，继续显示该位当前的 0 或 1。

- 失焦和 Enter 都经过 TemplateConditionProperties.vue 的 finishExpectedValueEdit，并调用只接受有限数字的 expectedNumber。单独的三个符号都会返回 null，留下非法草稿并弹出「变量期望值请输入有效数字」。已有的斜杠格式化只用于非编辑显示，beginExpectedValueEdit 从原始数值初始化草稿，导致重新点入时露出极大数。
- abbb.xml 已确认一期保存忽略位使用 1.7976931348623157E308。当前数据准备把该值作为有限 Double 交给 Keyword。「等于」的 ComparisonKeywordEvaluator 会用引用的独立期望值逐变量比较，并把各变量的结论和命中窗口合并。该路径目前没有忽略标记的判断，界面出现「/」仍可能让该位产生异常并影响整条条件。
- 建议在 Group 布尔子位的编辑入口单独识别三个符号，统一显示「/」，沿用已验证的数值标记保存和回显。普通数值字段、右侧参数和合法负数继续走现有数字规则。显式修改右侧默认期望值时，应防止批量下发覆盖已标记的忽略位。
- 判读侧在构造有效变量集合之前识别同一标记，在引用实例级跳过该位，并核查缺失采样和映射检查也不会因该引用而失败。同一字段以另一个独立引用参与判读时，仍应按该引用自身的期望值执行。全部子位被忽略时建议沿用「等于」空变量的 UNKNOWN 语义。
- 验收覆盖三个符号各自失焦和 Enter 提交、首次编辑及保存重开均显示「/」、切回 0 或 1 恢复参与、无效数字继续提示、忽略位失配或缺采样不影响其他位，以及全部忽略的结果。

## 忽略子位的实现和验证

前端按引用树识别 bit/group 容器下的布尔子位，提交三种忽略符号时写入 Double.MAX_VALUE，重新编辑显示斜杠。批量更新右侧期望值时保留已忽略的 Group 子位。后端在判读模型生成数据需求时排除标记引用，完全没有参与子位的容器也随之排除。独立引用以及其他数值字段继续参与原有计算。沿用达梦现有 DOUBLE 字段，无需迁移。

- 前端运行 node --test src/renderer/src/pages/template/utils/editorSession.test.mjs，实际 6 项通过。临时设置 FLIGHT_BACKEND_ORIGIN=http://localhost:8080 后运行 npm run build，实际退出码 0。
- 后端运行 mvn -o -pl flight-platform-app -am '-Dtest=IgnoredGroupReferenceTest,UserContextTemplateImportTest' '-Dsurefire.failIfNoSpecifiedTests=false' test，实际 7 项通过，BUILD SUCCESS。
- 待现场用 Electron、真实达梦和实际飞参记录验证保存重开及判读结果。

## Group 父行期望值摘要

当前编辑器按目标 ICD 的位宽及位号实时合成父行期望值。位 0 对应最低有效位。子位为 1 时置位，子位为 0 时保留为 0。两者都计入参与掩码。「/」位从掩码排除，显示字在该位补 0。部分位忽略时父行追加说明，全部忽略时显示「/（全部忽略）」。悬停可查看参与掩码、忽略位号及未配置位号。无法安全合成时显示「—」，并提示原因。

按现有 ICD 位号，abbb.xml 样本的显示字是 0xFFFEEFEF。它和一期画面的差异已记录。父行摘要仅在界面计算，数据库字段及判读输入沿用原契约。旧验收稿中与一期画面完全相同的父值要求，以这里的当前 ICD 合成约定为准。

## 父行回显复测与默认收起

复测截图中的 0.00 来自属性面板绑定错误。旧实现只给用于判断可见性的行附加期望值摘要，实际渲染仍使用完整行列表。现由完整行列表提供摘要，折叠时父行也能计算期望值。变量列表中的 Group 首次显示时默认收起。手动展开、收起的选择按引用保留，保存时随引用 ID 更新恢复。前端定向用例覆盖默认收起、父行摘要和显式展开的恢复。

## 父行悬停提示

悬停提示按「为 0 的位」「为 1 的位」「忽略的位」分三行列出位号，组内按升序排列，空组显示「无」。十六进制摘要仍显示在父行。

## 属性区可调整布局

条件属性面板默认按 55% 与 45% 分配给变量表和配置区，拖动中间分隔条调整宽度。配置区内的参数与图注、注释之间可上下调节，外层继续使用逻辑树和属性区之间的分隔条。相邻表格列可以拖动表头边缘调整，也可以用方向键。变量表缩窄后可横向滚动，Group 摘要保持单行，Group 子位使用 0、1、/ 显示。版本对比的左右每侧仍使用纵向排列。

## 导入时先匹配 Group 父字段

匹配预览与正式写入共用父字段优先的规则。对一期 XML 中明确标为 bit/group 且直接包含叶子子位的变量，先按报文、字段编码和控制值定位目标 ICD 父字段。父字段缺失或有歧义时要求确认，手工选择父字段后重新预览。子位自动匹配和手工绑定都限制在该父字段的直接子字段中，其他 Group 的同名子位不会成为有效匹配。已匹配子位与 ICD 定义完整一致时恢复父子引用，保留各子位的原始期望值。普通变量及其他历史嵌套结构仍使用原导入口径。

## 源规则与目标 ICD 的子位不完全一致

父字段确认后，源规则中无法唯一匹配的子位必须重新绑定到该 Group 下的可用子字段，或逐条确认忽略。忽略的源子位不会写入变量引用。目标 ICD 多出的子位保持未配置，表格悬停可查看其位号。只要至少一个子位成功绑定，保存后仍保留 Group 父行，已绑定子位保留原期望值。若所有源子位均跳过，导入向导提示至少绑定一个子位，避免无子引用的容器被提交。Group 部分配置沿用现有引用树和父子字段校验，无需数据库迁移。

## 完整 Group 地址范围与默认不判

此规则覆盖前一节的部分 Group 导入策略。更新后的 abbb.xml 不包含第 17、18 位。配套 ICD 的 Field0 仍定义 32 个子位，其中第 17、18 位对应 BoolField17、BoolField18。因此在预览中提示这两位默认不判，写入完整 ICD 引用树，在这两条引用上保存一期忽略标记。对源文件存在但未唯一匹配的字段，预览单列原因及可选映射，允许按默认不判继续导入。

目标 ICD 本身缺少定义的位没有有效 fieldId，列表按 Group 位宽展示只读的「未绑定 ICD 字段」及「/」，不用虚拟字段写库。已有 ICD 定义但默认不判的位可在导入后改写期望值。全部子位默认不判时仍可导入 Group，判读不读取该组数据。

## 导入预览逐位说明及手工期望值

Group 默认不判提示对每一个已有目标字段显示位号、字段编码和原因。源规则缺位与源子位未绑定分别说明。目标 ICD 也未定义的位单独提示，需要补齐 ICD 后才能配置。对于已有目标 ICD 定义的单比特字段，用户可直接在预览选择 0、1 或 /，其中 / 为默认。手工值校验目标字段必须是该 Group 下的单比特子字段。后续源字段成功绑定到同一位时，源期望值优先。

## 2026-12-14 闭环验收

前端 a81b4d9，后端 34b6f5b8。导入预览以蓝色「提示」标注缺位，按位号、子变量、原因、期望值四列展示。目标 ICD 已定义的缺位可选 /、0、1，未定义的位只读。

在各仓库根目录运行以下命令。

- 后端 `mvn -o -pl flight-platform-app -am '-Dtest=GroupParentImportPreviewTest,PartialGroupReferenceTest,UserContextTemplateImportTest,IgnoredGroupReferenceTest' '-Dsurefire.failIfNoSpecifiedTests=false' test` 输出 BUILD SUCCESS，16 项通过。
- 前端 `node --test src/renderer/src/pages/template/utils/editorSession.test.mjs src/renderer/src/pages/task/components/taskResultPropertyModel.test.mjs` 输出 pass 14、fail 0。
- 前端设置 `$env:FLIGHT_BACKEND_ORIGIN='http://localhost:8080'` 后执行 `npm run build`，退出码 0。

已用 Electron 独立预览第 17、18 位的提示表格。尚未在完整客户端实测 abbb.xml 导入、手动改值、保存和重开。
