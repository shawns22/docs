# fix-49 · 显示规格

- 三处共用 getBlockIcon。ASYNC 为橙色单块，TEMPLATE 参照全部保存，右上浅色后层、左下橙色前层，STOF 为灰色单块。缺失或未知类型回退普通图标。
- 同步 NestedAsynBlock.gif 与 compact PNG。三类图标在树内均为 16×16 CSS 像素，图文间隔 6px。
- 绘图报文树、变量表正文、ICD 项目树和冗余成员报文树采用 14px 字号、26px 行高。绘图筛选框高 26px。保留长名称提示。
- 不修改全局 DPI 规则、ICD 虚拟字段表、图表渲染引擎或后端接口。
