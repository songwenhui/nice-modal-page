import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

let counter = 0;

type NiceModalMod = typeof import('../src');

interface Setup {
  NiceModal: NiceModalMod['default'];
  isolate: ReturnType<NiceModalMod['default']['createProvider']>;
  Demo: React.FC<{ label?: string }>;
}

async function setup(): Promise<Setup> {
  vi.resetModules();
  const mod = await import('../src');
  const NiceModal = mod.default;
  mod.configure({ getPageName: () => `page-${counter++}` });
  const isolate = NiceModal.createProvider();

  const DemoComp: React.FC<{ label?: string }> = (props) => {
    const modal = NiceModal.useModal<{ label?: string }, { ok: boolean }>();
    return (
      <div data-testid="demo">
        <span data-testid="visible">{String(modal.visible)}</span>
        <span data-testid="args">{JSON.stringify(modal.args ?? props)}</span>
        <button data-testid="resolve" onClick={() => modal.resolve({ ok: true })}>resolve</button>
        <button data-testid="reject" onClick={() => modal.reject({ ok: false })}>reject</button>
        <button data-testid="hide" onClick={() => modal.hide()}>hide</button>
        <button data-testid="resolveHide" onClick={() => modal.resolveHide({ ok: true })}>resolveHide</button>
      </div>
    );
  };
  const Demo = NiceModal.create(DemoComp);
  return { NiceModal, isolate, Demo };
}

afterEach(() => {
  cleanup();
});

describe('nice-modal-page', () => {
  it('show 让弹窗可见并传入 args', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div data-testid="host" />
      </isolate.Provider>,
    );
    expect(screen.queryByTestId('demo')).toBeNull();
    await act(async () => {
      isolate.show(Demo, { label: 'hi' });
    });
    expect(screen.getByTestId('visible')).toHaveTextContent('true');
    expect(screen.getByTestId('args').textContent).toContain('"label":"hi"');
  });

  it('show 返回的 Promise 由 resolve 回传', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    let result: { ok: boolean } | undefined;
    isolate.show(Demo, {}).then((r) => {
      result = r as { ok: boolean };
    });
    await waitFor(() => expect(screen.getByTestId('resolve')).toBeInTheDocument());
    act(() => {
      fireEvent.click(screen.getByTestId('resolve'));
    });
    await waitFor(() => expect(result).toEqual({ ok: true }));
  });

  it('reject 回传给 show 的 Promise', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    let err: unknown;
    isolate.show<any, any>(Demo, {}).catch((e) => {
      err = e;
    });
    await waitFor(() => expect(screen.getByTestId('reject')).toBeInTheDocument());
    act(() => {
      fireEvent.click(screen.getByTestId('reject'));
    });
    await waitFor(() => expect(err).toEqual({ ok: false }));
  });

  it('hide 后 visible 为 false', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    await act(async () => {
      isolate.show(Demo, {});
    });
    await act(async () => {
      isolate.hide(Demo);
    });
    expect(screen.getByTestId('visible')).toHaveTextContent('false');
  });

  it('hide 返回的 Promise 由 resolveHide 回传', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    await act(async () => {
      isolate.show(Demo, {});
    });
    let result: unknown;
    isolate.hide<any, any>(Demo).then((r) => {
      result = r;
    });
    await waitFor(() => expect(screen.getByTestId('resolveHide')).toBeInTheDocument());
    act(() => {
      fireEvent.click(screen.getByTestId('resolveHide'));
    });
    await waitFor(() => expect(result).toEqual({ ok: true }));
  });

  it('remove 卸载弹窗节点', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    await act(async () => {
      isolate.show(Demo, {});
    });
    expect(screen.getByTestId('demo')).toBeInTheDocument();
    await act(async () => {
      isolate.remove(Demo);
    });
    expect(screen.queryByTestId('demo')).toBeNull();
  });

  it('update 更新 args', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    await act(async () => {
      isolate.show(Demo, { label: 'v1' });
    });
    expect(screen.getByTestId('args').textContent).toContain('v1');
    await act(async () => {
      isolate.update(Demo, { label: 'v2' });
    });
    expect(screen.getByTestId('args').textContent).toContain('v2');
  });

  it('页面级隔离：A 的 show 不会在 B 中渲染', async () => {
    vi.resetModules();
    const mod = await import('../src');
    const NiceModal = mod.default;
    mod.configure({ getPageName: () => 'A' });
    const isoA = NiceModal.createProvider();
    mod.configure({ getPageName: () => 'B' });
    const isoB = NiceModal.createProvider();

    const Comp: React.FC = () => {
      const modal = NiceModal.useModal<Record<string, never>, unknown>();
      return <div data-testid="demo">{String(modal.visible)}</div>;
    };
    const Demo = NiceModal.create(Comp);

    render(
      <>
        <isoA.Provider>
          <div data-testid="hostA" />
        </isoA.Provider>
        <isoB.Provider>
          <div data-testid="hostB" />
        </isoB.Provider>
      </>,
    );
    await act(async () => {
      isoA.show(Demo, {});
    });
    // 只有 A 渲染了 Demo，B 的 store 中没有该弹窗
    expect(screen.getAllByTestId('demo').length).toBe(1);
  });

  it('字符串 id + register 调用', async () => {
    const { NiceModal, isolate, Demo } = await setup();
    NiceModal.register({ id: 'str-demo', comp: Demo });
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    await act(async () => {
      isolate.show('str-demo', { label: 'str' });
    });
    expect(screen.getByTestId('visible')).toHaveTextContent('true');
    expect(screen.getByTestId('args').textContent).toContain('str');
  });

  it('hide 带 removeTime 延迟移除', async () => {
    const { isolate, Demo } = await setup();
    render(
      <isolate.Provider>
        <div />
      </isolate.Provider>,
    );
    vi.useFakeTimers();
    try {
      await act(async () => {
        isolate.show(Demo, {});
      });
      expect(screen.getByTestId('demo')).toBeInTheDocument();
      await act(async () => {
        isolate.hide(Demo, 1000);
      });
      expect(screen.getByTestId('visible')).toHaveTextContent('false');
      expect(screen.getByTestId('demo')).toBeInTheDocument();
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.queryByTestId('demo')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
