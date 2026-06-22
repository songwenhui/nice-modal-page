# nice-modal-page

> Promise 化、页面级隔离的 React 弹窗管理方案。

基于 [`@ebay/nice-modal-react`](https://github.com/eBay/nice-modal-react) 改造而来，在保留其「命令式调用 + 声明式渲染」核心思想的基础上，新增两个关键能力：

1. **页面级隔离** —— 以 `pageName` 为 key 为每个页面/容器创建独立的 Provider 与状态桶，避免多页面弹窗互相串扰（适合 Taro 小程序多页面、多容器微前端等场景）。
2. **Promise 化的双向回传** —— `show()` / `hide()` 均返回 Promise，组件内可通过 `resolve` / `reject` / `resolveHide` / `rejectHide` 把数据回传给调用方。

同时**完全移除了对 Taro 的硬依赖**，可在任意 React 项目（Web / RN / Taro）中使用。

---

## 特性

- ✅ 命令式 API：`show` / `hide` / `remove` / `add` / `update`
- ✅ 声明式渲染：`NiceModal.create(Comp)` 包裹的组件通过 `useModal()` 读取状态
- ✅ Promise 化：`show()` 返回的 Promise 可被弹窗内部 `resolve/reject`
- ✅ 页面级隔离：`getPageName` 可注入，每个页面独立状态
- ✅ 零运行时依赖，仅以 `react` / `react-dom` 为 peerDependency
- ✅ 完整 TypeScript 类型

---

## 安装

```bash
npm install nice-modal-page
# or
pnpm add nice-modal-page
# or
yarn add nice-modal-page
```

---

## 快速上手

### 1. 放置 Provider

```tsx
import NiceModal from 'nice-modal-page';

function App() {
  // useIsolateProvider 返回当前页面的隔离实例（按 getPageName 缓存）
  const NiceModalIsolate = NiceModal.useIsolateProvider();

  return (
    <NiceModalIsolate.Provider>
      <YourApp />
    </NiceModalIsolate.Provider>
  );
}
```

### 2. 定义弹窗组件

```tsx
import { View } from 'react-native'; // 或任意 UI
import NiceModal from 'nice-modal-page';

const MyDialog: React.FC<{ title: string }> = (props) => {
  const modal = NiceModal.useModal<{ title: string }, { confirmed: boolean }>();

  return (
    <View visible={modal.visible}>
      <Text>{modal.args?.title}</Text>
      <button onClick={() => modal.hide()}>关闭</button>
      <button onClick={() => modal.resolve({ confirmed: true })}>确认</button>
    </View>
  );
};

// 关键：用 create 包裹，注入 id / pageName / props
export default NiceModal.create(MyDialog);
```

### 3. 命令式调用

```tsx
import NiceModal from 'nice-modal-page';
import MyDialog from './MyDialog';

const NiceModalIsolate = NiceModal.useIsolateProvider();

const result = await NiceModalIsolate.show(MyDialog, { title: '确认删除？' });
console.log(result); // { confirmed: true }  ← 来自 modal.resolve()
```

---

## API

### `NiceModal.useIsolateProvider(): NiceModalIsolate`

返回当前页面（由 `getPageName()` 决定）的隔离实例。同一 `pageName` 下返回缓存实例。实例结构：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `pageName` | `string` | 隔离标识 |
| `Provider` | `FC<ProviderProps>` | 包裹 Provider |
| `add` | `(modal, args) => void` | 仅挂载，不显示 |
| `show` | `(modal, args?, removeTime?) => Promise<R>` | 显示，返回 Promise |
| `hide` | `(modal, removeTime?) => Promise<R>` | 隐藏，返回 Promise |
| `remove` | `(modal) => void` | 立即移除 |
| `update` | `(modal, args) => void` | 更新 props |

`modal` 参数既可以是**组件**（自动注册），也可以是**字符串 id**（需配合 `register`）。

### `NiceModal.useModal<P, R>(params?): UseModalType<P, R>`

在弹窗组件内部读取自身状态。返回：

| 字段 | 说明 |
| --- | --- |
| `id` | 弹窗 id |
| `args` | 调用 `show` 时传入的参数 |
| `visible` | 是否可见 |
| `show(args, removeTime?)` | 显示自身 |
| `hide(removeTime?)` | 隐藏自身 |
| `remove()` | 移除自身 |
| `resolve(args)` | resolve `show()` 返回的 Promise |
| `reject(args)` | reject `show()` 返回的 Promise |
| `resolveHide(args)` | resolve `hide()` 返回的 Promise |
| `rejectHide(args)` | reject `hide()` 返回的 Promise |

### `NiceModal.create(Comp)(hocProps)`

高阶组件，注入 `id` / `pageName` / `props`。被包裹的组件通过 props 接收参数，通过 `useModal()` 读取状态与操作。

### `NiceModal.createProvider(): NiceModalIsolate`

显式创建一个隔离实例（通常 `useIsolateProvider` 已够用）。

### `NiceModal.register({ id, comp })` / `NiceModal.unregister({ id?, comp? })`

手动注册 / 注销组件。使用字符串 id 调用 `show` 时需要先注册。

### `NiceModal.configure(config)`

全局配置：

```ts
interface NiceModalConfig {
  /** 获取当前页面名，用于页面级隔离的 key。默认 () => 'default' */
  getPageName?: () => string;
}
```

---

## 页面级隔离

默认 `getPageName` 返回 `'default'`，即**单 Provider 场景**：所有弹窗共享一个状态桶，行为等同 `@ebay/nice-modal-react`。

多页面项目（如 Taro 小程序）可注入真实页面名获取逻辑，使每个页面拥有独立状态：

```ts
// 应用入口
import { configure } from 'nice-modal-page';
import { getCurrentPage } from '@/pureBiz/url'; // 你项目的页面名获取方法

configure({ getPageName });
```

> 相对原版 `fe-clite-hybrid` 的改进：原版 `dispatch` 为模块级共享变量，多页面时后挂载的 Provider 会覆盖前者的 dispatch，导致隔离失效。本包将 `dispatch` 收敛进每个隔离实例的闭包，真正实现页面隔离。

---

## 迁移自原项目 NiceModal

若从 `fe-clite-hybrid` 的 `@/ui/NiceModal` 迁移：

1. `import { NiceModal } from '@/ui'` → `import NiceModal from 'nice-modal-page'`
2. 原代码依赖 `getCurrentPage`，在入口调用 `configure({ getPageName: getCurrentPage })`
3. `Provider` 的 `hasWrapper`（原用 Taro `View`）改为可选 `Wrapper` 组件，默认 `Fragment`：

```tsx
<NiceModalIsolate.Provider Wrapper={({ children }) => <div>{children}</div>}>
```

4. 其余 API（`useModal` / `create` / `show` / `hide` / `remove` / `update` / `resolve` / `reject` / `resolveHide` / `rejectHide`）签名完全一致。

---

## TypeScript

泛型约定：

```ts
// useModal<P, R>：P 为 args 类型，R 为 resolve/reject 的回传类型
const modal = NiceModal.useModal<{ title: string }, { confirmed: boolean }>();
modal.args?.title;        // string
modal.resolve({ confirmed: true }); // OK
```

---

## License

MIT
