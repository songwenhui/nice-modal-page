import React, { PropsWithChildren, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';

import { configure, getPageName } from './config';
import type {
  AddFunc,
  HideFunc,
  IAnyObject,
  NiceModalAction,
  NiceModalCallbacks,
  NiceModalHocProps,
  NiceModalIsolate,
  NiceModalState,
  NiceModalStore,
  ProviderProps,
  RemoveFunc,
  ShowFunc,
  UpdateFunc,
  UseModalParams,
  UseModalType,
} from './types';

export type {
  AddFunc,
  HideFunc,
  IAnyObject,
  NiceModalAction,
  NiceModalCallbacks,
  NiceModalConfig,
  NiceModalHocProps,
  NiceModalIsolate,
  NiceModalState,
  NiceModalStore,
  ProviderProps,
  RemoveFunc,
  ShowFunc,
  UpdateFunc,
  UseModalParams,
  UseModalType,
} from './types';
export { configure, getConfig, getPageName, resetConfig } from './config';

const symModalId = Symbol('NiceModalId');
const NiceModalIdContext = React.createContext<{ id: string; pageName: string }>({ id: '', pageName: '' });
const MODAL_REGISTRY: {
  [id: string]: {
    comp: React.FC<any>;
  };
} = {};

/** 兜底 context，用于未嵌套在 Provider 内时的降级 */
const fallbackContext = React.createContext<NiceModalStore>({});

/** create HOC 实际注入的 props */
type CreateHocProps<P> = NiceModalHocProps & { props?: P };

/** 创建 */
const create =
  <P extends IAnyObject>(Comp: React.ComponentType<P>): React.FC<CreateHocProps<P>> =>
  ({ id = '', pageName = '', props }) => {
    const cVal = useMemo(() => ({ id, pageName }), [id, pageName]);
    return (
      <NiceModalIdContext.Provider value={cVal}>
        {/* 找到对应 ID 的参数，传入内部真实组件 */}
        <Comp {...(props as P)} />
      </NiceModalIdContext.Provider>
    );
  };

/** 按 pageName 缓存的隔离实例 */
const modalsMap: Record<string, NiceModalIsolate> = {};
/** 防止和旧版本的 NiceModal 的 id 冲突 */
let uidSeed = 1000;
const getUid = () => `_nice_modal_${uidSeed++}`;
const modalCallbacks: NiceModalCallbacks = {};
const hideModalCallbacks: NiceModalCallbacks = {};
const getModalId = (modal: string | React.FC<any>): string => {
  if (typeof modal === 'string') return modal as string;
  // @ts-ignore
  if (!modal[symModalId]) {
    // @ts-ignore
    modal[symModalId] = getUid();
  }
  // @ts-ignore
  return modal[symModalId];
};

function addModal<P extends IAnyObject>(modalId: string, args?: P): NiceModalAction {
  return {
    type: 'nice-modal/add',
    payload: {
      modalId,
      args,
    },
  };
}

function showModal<P extends IAnyObject>(modalId: string, args?: P, removeTime?: number): NiceModalAction {
  return {
    type: 'nice-modal/show',
    payload: {
      modalId,
      args,
      removeTime,
    },
  };
}
function hideModal(modalId: string, removeTime?: number): NiceModalAction {
  return {
    type: 'nice-modal/hide',
    payload: {
      modalId,
      removeTime,
    },
  };
}
function removeModal(modalId: string): NiceModalAction {
  return {
    type: 'nice-modal/remove',
    payload: {
      modalId,
    },
  };
}

function updateModal<P extends IAnyObject>(modalId: string, args?: P): NiceModalAction {
  return {
    type: 'nice-modal/update',
    payload: {
      modalId,
      args,
    },
  };
}

/** 注册 */
const register = <T extends IAnyObject>(params: { id?: string; comp: React.FC<T> }): void => {
  const { id = '', comp } = params;
  const modalId = getModalId(comp);
  const _id = id || modalId;
  if (!MODAL_REGISTRY[_id]) {
    MODAL_REGISTRY[_id] = { comp };
  }
};

/** 取消注册 */
const unregister = (params: { id?: string; comp?: React.FC<any> }): void => {
  const { id = '', comp } = params;
  const modalId = comp && getModalId(comp);
  const _id = id || modalId;
  if (!_id) return;
  delete MODAL_REGISTRY[_id];
};

/** 展示（命令式，基于 pageName 路由到对应 isolate） */
function niceShow<T extends IAnyObject>(pageName: string, modal: string | React.FC<T>, args?: T, removeTime?: number) {
  const nicemodal = modalsMap[pageName];
  if (!nicemodal) {
    console.warn(`[nice-modal-page] No provider found for page "${pageName}". Did you forget <NiceModalIsolate.Provider>?`);
    return;
  }
  nicemodal.show<T, IAnyObject>(modal, args, removeTime);
}
/** 隐藏 */
function niceHide<T extends IAnyObject>(pageName: string, modal: string | React.FC<T>, removeTime?: number) {
  const nicemodal = modalsMap[pageName];
  if (!nicemodal) return;
  nicemodal.hide<T, IAnyObject>(modal, removeTime);
}
/** 删除 */
const niceRemove = <T extends IAnyObject>(pageName: string, modal: string | React.FC<T>): void => {
  const nicemodal = modalsMap[pageName];
  if (!nicemodal) return;
  nicemodal.remove<T>(modal);
};

export function useModal<P extends IAnyObject, R extends IAnyObject>(params?: UseModalParams<P>): UseModalType<P, R> {
  const { modalId = '', modal, args } = params || {};
  const { id: contextModalId, pageName } = useContext(NiceModalIdContext);
  // 部分场景（页面返回时）获取的页面名不准确，需要记录首次挂载时的页面名称
  const pageNameRef = useRef(pageName || getPageName());

  const nicemodal = modalsMap[pageNameRef.current];
  const modals = useContext(nicemodal?.NiceModalContext ?? fallbackContext);
  let _modalId: string | null = modalId;
  const isUseComponent = modal && typeof modal !== 'string';
  if (!_modalId) {
    modal ? (_modalId = getModalId(modal)) : (_modalId = contextModalId);
  }

  if (!_modalId) {
    console.error('No modal id found in NiceModal.useModal');
  }

  const mid = _modalId as string;
  useEffect(() => {
    if (mid && isUseComponent && !MODAL_REGISTRY[mid]) {
      register<P>({ id: mid, comp: modal as React.FC<P> });
    }
  }, [isUseComponent, mid, modal, args]);

  const modalInfo = modals[mid];

  const showCallback = useCallback(
    (arg: P, removeTime?: number) => niceShow<P>(pageNameRef.current, mid, arg, removeTime),
    [mid],
  );
  const hideCallback = useCallback((removeTime?: number) => niceHide(pageNameRef.current, mid, removeTime), [mid]);
  const removeCallback = useCallback(() => niceRemove(pageNameRef.current, mid), [mid]);
  const resolveCallback = useCallback(
    (arg: R) => {
      modalCallbacks[mid]?.resolve(arg);
      delete modalCallbacks[mid];
    },
    [mid],
  );
  const rejectCallback = useCallback(
    (arg: R) => {
      modalCallbacks[mid]?.reject(arg);
      delete modalCallbacks[mid];
    },
    [mid],
  );
  const resolveHide = useCallback(
    (arg: R) => {
      hideModalCallbacks[mid]?.resolve(arg);
      delete hideModalCallbacks[mid];
    },
    [mid],
  );
  const rejectHide = useCallback(
    (arg: R) => {
      hideModalCallbacks[mid]?.reject(arg);
      delete hideModalCallbacks[mid];
    },
    [mid],
  );

  return {
    id: mid,
    args: modalInfo?.args as P,
    visible: !!modalInfo?.visible,
    show: showCallback,
    hide: hideCallback,
    remove: removeCallback,
    resolve: resolveCallback,
    reject: rejectCallback,
    resolveHide,
    rejectHide,
  };
}

const createProvider = (): NiceModalIsolate => {
  const pageName = getPageName();
  const cached = modalsMap[pageName];
  if (cached) return cached;

  const initialState: NiceModalStore = {};
  const removeTimer: Record<string, ReturnType<typeof setTimeout>> = {};
  const NiceModalContext = React.createContext<NiceModalStore>(initialState);

  // 每个隔离实例拥有独立的 dispatch，避免多页面互相串扰（修复原版模块级 dispatch 共享问题）
  let dispatch: React.Dispatch<NiceModalAction> = () => {
    console.log('No dispatch method detected, did you embed your app with NiceModal.Provider?');
  };

  // Modal reducer used in useReducer hook.
  const reducer = (state: NiceModalStore = initialState, action: NiceModalAction): NiceModalStore => {
    switch (action.type) {
      // 仅仅将弹窗 dom 添加到页面中
      case 'nice-modal/add': {
        const { modalId, args } = action.payload;
        return {
          ...state,
          [modalId]: {
            ...state[modalId],
            id: modalId,
            args,
            visible: false,
          },
        };
      }
      case 'nice-modal/show': {
        const { modalId, args, removeTime } = action.payload;
        clearTimeout(removeTimer[modalId]);
        return {
          ...state,
          [modalId]: {
            ...state[modalId],
            id: modalId,
            args,
            visible: true,
            removeTime,
          },
        };
      }
      case 'nice-modal/hide': {
        const { modalId, removeTime } = action.payload;
        const currState = state[modalId];
        if (!currState) return state;
        if (removeTime !== undefined || currState.removeTime !== undefined) {
          // 延迟删除弹窗节点
          removeTimer[modalId] = setTimeout(
            () => {
              remove(modalId);
            },
            removeTime !== undefined ? removeTime : (currState.removeTime as number),
          );
        }
        return {
          ...state,
          [modalId]: {
            ...state[modalId],
            visible: false,
          },
        };
      }
      case 'nice-modal/remove': {
        const { modalId } = action.payload;
        clearTimeout(removeTimer[modalId]);
        const newState = { ...state };
        delete newState[modalId];
        return newState;
      }
      case 'nice-modal/update': {
        const { modalId, args } = action.payload;

        return {
          ...state,
          [modalId]: {
            ...state[modalId],
            id: modalId,
            args,
          },
        };
      }
      default:
        return state;
    }
  };

  /** 仅挂载（不显示） */
  const add: AddFunc = function <T extends IAnyObject>(modal: string | React.FC<T>, args?: T) {
    const modalId = getModalId(modal);
    if (typeof modal !== 'string' && !MODAL_REGISTRY[modalId]) {
      register<T>({ id: modalId, comp: modal });
    }

    dispatch(addModal<T>(modalId, args));
  };

  /** 展示 */
  const show: ShowFunc = function <T extends IAnyObject, R extends IAnyObject>(
    modal: string | React.FC<T>,
    args?: T,
    removeTime?: number,
  ) {
    const modalId = getModalId(modal);
    if (typeof modal !== 'string' && !MODAL_REGISTRY[modalId]) {
      register<T>({ id: modalId, comp: modal });
    }

    dispatch(showModal<T>(modalId, args, removeTime));

    let theResolve!: (args: R) => void;
    let theReject!: (args: R) => void;
    const promise = new Promise<R>((resolve, reject) => {
      theResolve = resolve;
      theReject = reject;
    });
    if (!modalCallbacks[modalId]) {
      modalCallbacks[modalId] = {
        resolve: theResolve as (args: IAnyObject) => void,
        reject: theReject as (args: IAnyObject) => void,
        promise: promise as Promise<IAnyObject>,
      };
    }
    return promise;
  };
  /** 隐藏 */
  const hide: HideFunc = function <T extends IAnyObject, R extends IAnyObject>(
    modal: string | React.FC<T>,
    removeTime?: number,
  ) {
    const modalId = getModalId(modal);
    dispatch(hideModal(modalId, removeTime));
    delete modalCallbacks[modalId];
    let theResolve!: (args: R) => void;
    let theReject!: (args: R) => void;
    const promise = new Promise<R>((resolve, reject) => {
      theResolve = resolve;
      theReject = reject;
    });
    if (!hideModalCallbacks[modalId]) {
      hideModalCallbacks[modalId] = {
        resolve: theResolve as (args: IAnyObject) => void,
        reject: theReject as (args: IAnyObject) => void,
        promise: promise as Promise<IAnyObject>,
      };
    }
    return promise;
  };

  /** 删除 */
  const remove: RemoveFunc = function <T extends IAnyObject>(modal: string | React.FC<T>) {
    const modalId = getModalId(modal);
    dispatch(removeModal(modalId));
    delete modalCallbacks[modalId];
    delete hideModalCallbacks[modalId];
  };

  /** 更新 props */
  const update: UpdateFunc = function <T extends IAnyObject>(modal: string | React.FC<T>, args?: T) {
    const modalId = getModalId(modal);
    if (typeof modal !== 'string' && !MODAL_REGISTRY[modalId]) {
      register<T>({ id: modalId, comp: modal });
    }

    dispatch(updateModal<T>(modalId, args));
  };

  const Provider: React.FC<ProviderProps & PropsWithChildren> = ({ children, stateChange, hasWrapper = false, Wrapper }) => {
    // 初始弹窗信息
    const [modals, _dispatch] = useReducer(reducer, initialState);
    dispatch = _dispatch;
    const WrapperComp = Wrapper || React.Fragment;
    const ProviderDom = (
      <NiceModalContext.Provider value={modals}>
        {children}
        <NiceModalPlaceholder stateChange={stateChange} />
      </NiceModalContext.Provider>
    );
    return <>{hasWrapper || Wrapper ? <WrapperComp>{ProviderDom}</WrapperComp> : ProviderDom}</>;
  };

  const NiceModalPlaceholder: React.FC<Pick<ProviderProps, 'stateChange'>> = ({ stateChange }) => {
    const modals = useContext(NiceModalContext);
    // 根据弹窗信息找到需要渲染的弹窗 ID （NiceModal.show 时更新）
    const visibleModalIds = Object.keys(modals).filter((id) => Boolean(modals[id]));
    // 找到对应创建的高阶组件(NiceModal.show 时注册）
    const toRender = visibleModalIds
      .filter((id) => MODAL_REGISTRY[id])
      .map((id) => {
        stateChange?.(modals[id]);
        return {
          id,
          ...MODAL_REGISTRY[id],
          props: modals[id].args,
        };
      });

    return (
      <>
        {/* 渲染 NiceModal.create 创建的高阶组件，并注入 ID */}
        {toRender.map((t) => (
          <t.comp key={t.id} id={t.id} pageName={pageName} props={t.props} />
        ))}
      </>
    );
  };

  modalsMap[pageName] = {
    pageName,
    Provider,
    NiceModalContext,
    add,
    show,
    hide,
    remove,
    update,
  };

  return modalsMap[pageName];
};

const useIsolateProvider = () => {
  const NiceModalIsolateRef = useRef<NiceModalIsolate | undefined>(undefined);
  const NiceModalIsolate = NiceModalIsolateRef.current || createProvider();
  useEffect(() => {
    NiceModalIsolateRef.current = NiceModalIsolate;
  }, [NiceModalIsolate]);
  return NiceModalIsolate;
};

const NiceModal = {
  useModal,
  create,
  createProvider,
  useIsolateProvider,
  register,
  unregister,
  configure,
};

export default NiceModal;
