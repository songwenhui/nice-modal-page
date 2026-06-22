import type { FC } from 'react';

/** 任意对象类型，沿用原项目全局类型语义 */
export type IAnyObject = Record<string, any>;

/** 弹窗状态 */
export interface NiceModalState {
  id: string;
  /** 弹窗关闭后延迟删除弹窗节点 */
  removeTime?: number;
  args?: IAnyObject;
  visible?: boolean;
}

/** 弹窗 store：以 modalId 为键 */
export interface NiceModalStore {
  [key: string]: NiceModalState;
}

/** reducer action */
export interface NiceModalAction {
  type: string;
  payload: {
    modalId: string;
    args?: IAnyObject;
    removeTime?: number;
  };
}

/** create HOC 注入的额外 props */
export interface NiceModalHocProps {
  id?: string;
  pageName?: string;
  props?: IAnyObject;
}

/** Promise 回调集合 */
export interface NiceModalCallbacks {
  [modalId: string]: {
    resolve: (args: IAnyObject) => void;
    reject: (args: IAnyObject) => void;
    promise: Promise<IAnyObject>;
  };
}

/** Provider 配置 */
export interface ProviderProps {
  /** 是否用 wrapper 包裹（默认 false，使用 Fragment） */
  hasWrapper?: boolean;
  /** 自定义包裹组件，默认使用 Fragment */
  Wrapper?: FC<{ children?: React.ReactNode }>;
  /** 弹窗状态变更回调 */
  stateChange?: (modal: NiceModalState) => void;
}

/** useModal 返回值 */
export interface UseModalType<P, R> {
  id: string;
  args?: P;
  visible: boolean;
  show: (args: P, removeTime?: number) => void;
  hide: (removeTime?: number) => void;
  remove: () => void;
  resolve: (args: R) => void;
  reject: (args: R) => void;
  resolveHide: (args: R) => void;
  rejectHide: (args: R) => void;
}

/** useModal 入参 */
export interface UseModalParams<P> {
  modalId?: string;
  modal?: FC<P>;
  args?: P;
}

/** 页面级隔离实例 */
export interface NiceModalIsolate {
  pageName: string;
  Provider: FC<ProviderProps & { children?: React.ReactNode }>;
  NiceModalContext: React.Context<NiceModalStore>;
  add: AddFunc;
  show: ShowFunc;
  hide: HideFunc;
  remove: RemoveFunc;
  /** 用来更新 NiceModal 的 props */
  update: UpdateFunc;
}

/** 全局配置项 */
export interface NiceModalConfig {
  /**
   * 获取当前页面名称，用于页面级隔离的 key。
   * 默认返回 'default'，即单 Provider 场景。
   * 跨端/多页面项目可注入 Taro 的 getCurrentPage 等。
   */
  getPageName?: () => string;
}

export type AddFunc = <T extends IAnyObject>(modal: string | FC<T>, args?: T) => void;
export type ShowFunc = <T extends IAnyObject, R extends IAnyObject>(
  modal: string | FC<T>,
  args?: T,
  removeTime?: number,
) => Promise<R>;
export type HideFunc = <T extends IAnyObject, R extends IAnyObject>(
  modal: string | FC<T>,
  removeTime?: number,
) => Promise<R>;
export type RemoveFunc = <T extends IAnyObject>(modal: string | FC<T>) => void;
export type UpdateFunc = <T extends IAnyObject>(modal: string | FC<T>, args?: T) => void;
