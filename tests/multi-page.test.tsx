import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type NiceModalMod = typeof import('../src');
type Isolate = ReturnType<NiceModalMod['default']['createProvider']>;

interface MultiSetup {
  NiceModal: NiceModalMod['default'];
  isoA: Isolate;
  isoB: Isolate;
  DemoA: React.FC<{ value?: string }>;
  DemoB: React.FC<{ value?: string }>;
}

/** 构造两个不同 pageName 的隔离实例，共享同一模块状态（模拟多页面） */
async function setupMulti(): Promise<MultiSetup> {
  vi.resetModules();
  const mod = await import('../src');
  const NiceModal = mod.default;

  mod.configure({ getPageName: () => 'pageA' });
  const isoA = NiceModal.createProvider();
  mod.configure({ getPageName: () => 'pageB' });
  const isoB = NiceModal.createProvider();

  const makeComp = (tag: 'A' | 'B') => {
    const Comp: React.FC<{ value?: string }> = (props) => {
      const modal = NiceModal.useModal<{ value?: string }, { ok: boolean; tag: string }>();
      return (
        <div data-testid={`demo-${tag}`}>
          <span data-testid={`visible-${tag}`}>{String(modal.visible)}</span>
          <span data-testid={`args-${tag}`}>{JSON.stringify(modal.args ?? props)}</span>
          <button data-testid={`resolve-${tag}`} onClick={() => modal.resolve({ ok: true, tag })}>resolve</button>
          <button data-testid={`hide-${tag}`} onClick={() => modal.hide()}>hide</button>
        </div>
      );
    };
    return Comp;
  };

  const DemoA = NiceModal.create(makeComp('A'));
  const DemoB = NiceModal.create(makeComp('B'));
  return { NiceModal, isoA, isoB, DemoA, DemoB };
}

function renderBoth(isoA: Isolate, isoB: Isolate) {
  return render(
    <>
      <isoA.Provider>
        <div data-testid="hostA" />
      </isoA.Provider>
      <isoB.Provider>
        <div data-testid="hostB" />
      </isoB.Provider>
    </>,
  );
}

afterEach(() => {
  cleanup();
});

describe('多页面状态隔离', () => {
  it('两页面各自 show 不同弹窗，独立渲染且 args 不串扰', async () => {
    const { isoA, isoB, DemoA, DemoB } = await setupMulti();
    renderBoth(isoA, isoB);
    await act(async () => {
      isoA.show(DemoA, { value: 'a1' });
    });
    await act(async () => {
      isoB.show(DemoB, { value: 'b1' });
    });
    expect(screen.getByTestId('demo-A')).toBeInTheDocument();
    expect(screen.getByTestId('demo-B')).toBeInTheDocument();
    expect(screen.getByTestId('args-A').textContent).toContain('a1');
    expect(screen.getByTestId('args-B').textContent).toContain('b1');
    expect(screen.getByTestId('args-A').textContent).not.toContain('b1');
  });

  it('A 的弹窗只渲染一次，不会出现在 B 的 Provider', async () => {
    const { isoA, isoB, DemoA } = await setupMulti();
    renderBoth(isoA, isoB);
    await act(async () => {
      isoA.show(DemoA, {});
    });
    expect(screen.getAllByTestId('demo-A').length).toBe(1);
    expect(screen.queryByTestId('demo-B')).toBeNull();
  });

  it('A 隐藏不影响 B 的可见状态', async () => {
    const { isoA, isoB, DemoA, DemoB } = await setupMulti();
    renderBoth(isoA, isoB);
    await act(async () => {
      isoA.show(DemoA, {});
    });
    await act(async () => {
      isoB.show(DemoB, {});
    });
    expect(screen.getByTestId('visible-A')).toHaveTextContent('true');
    expect(screen.getByTestId('visible-B')).toHaveTextContent('true');

    await act(async () => {
      isoA.hide(DemoA);
    });
    expect(screen.getByTestId('visible-A')).toHaveTextContent('false');
    expect(screen.getByTestId('visible-B')).toHaveTextContent('true');
  });

  it('A 移除不影响 B', async () => {
    const { isoA, isoB, DemoA, DemoB } = await setupMulti();
    renderBoth(isoA, isoB);
    await act(async () => {
      isoA.show(DemoA, {});
    });
    await act(async () => {
      isoB.show(DemoB, {});
    });
    await act(async () => {
      isoA.remove(DemoA);
    });
    expect(screen.queryByTestId('demo-A')).toBeNull();
    expect(screen.getByTestId('demo-B')).toBeInTheDocument();
    expect(screen.getByTestId('visible-B')).toHaveTextContent('true');
  });

  it('A 更新 args 不影响 B', async () => {
    const { isoA, isoB, DemoA, DemoB } = await setupMulti();
    renderBoth(isoA, isoB);
    await act(async () => {
      isoA.show(DemoA, { value: 'a1' });
    });
    await act(async () => {
      isoB.show(DemoB, { value: 'b1' });
    });
    await act(async () => {
      isoA.update(DemoA, { value: 'a2' });
    });
    expect(screen.getByTestId('args-A').textContent).toContain('a2');
    expect(screen.getByTestId('args-A').textContent).not.toContain('a1');
    expect(screen.getByTestId('args-B').textContent).toContain('b1');
  });

  it('两页面 Promise 独立 resolve，互不误触发', async () => {
    const { isoA, isoB, DemoA, DemoB } = await setupMulti();
    renderBoth(isoA, isoB);
    let rA: { ok: boolean; tag: string } | undefined;
    let rB: { ok: boolean; tag: string } | undefined;
    isoA.show(DemoA, {}).then((r) => {
      rA = r as { ok: boolean; tag: string };
    });
    isoB.show(DemoB, {}).then((r) => {
      rB = r as { ok: boolean; tag: string };
    });

    await waitFor(() => expect(screen.getByTestId('resolve-A')).toBeInTheDocument());
    act(() => {
      fireEvent.click(screen.getByTestId('resolve-A'));
    });
    await waitFor(() => expect(rA).toEqual({ ok: true, tag: 'A' }));
    // A resolve 后 B 的 Promise 尚未 resolve
    expect(rB).toBeUndefined();

    act(() => {
      fireEvent.click(screen.getByTestId('resolve-B'));
    });
    await waitFor(() => expect(rB).toEqual({ ok: true, tag: 'B' }));
  });

  it('同 pageName 的 createProvider 返回缓存实例（幂等）', async () => {
    vi.resetModules();
    const mod = await import('../src');
    mod.configure({ getPageName: () => 'same-page' });
    const iso1 = mod.default.createProvider();
    const iso2 = mod.default.createProvider();
    expect(iso1).toBe(iso2);
    expect(iso1.show).toBe(iso2.show);
  });

  it('默认 getPageName 时所有调用共享同一隔离实例', async () => {
    vi.resetModules();
    const mod = await import('../src');
    // 不 configure，使用默认 () => 'default'
    const iso1 = mod.default.createProvider();
    const iso2 = mod.default.createProvider();
    expect(iso1).toBe(iso2);
    expect(iso1.pageName).toBe('default');
  });
});
