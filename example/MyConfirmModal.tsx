import React from 'react';

import NiceModal from '../src';

type MyConfirmArgs = { title: string; content: string };
type MyConfirmResult = { confirmed: boolean };

/**
 * 一个用 NiceModal.create 包裹的确认弹窗。
 * - props 来自 show 时传入的 args（由 create HOC 注入）
 * - 内部用 useModal 读取状态、控制关闭、回传结果
 */
const MyConfirmModal: React.FC<MyConfirmArgs> = ({ title, content }) => {
  const modal = NiceModal.useModal<MyConfirmArgs, MyConfirmResult>();

  const handleConfirm = () => {
    // 把结果回传给 show() 的调用方
    modal.resolve({ confirmed: true });
    modal.hide();
  };

  const handleCancel = () => {
    modal.reject({ confirmed: false });
    modal.hide();
  };

  if (!modal.visible) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', padding: 20, borderRadius: 8, width: 320 }}>
        <h3 style={{ margin: '0 0 8px' }}>{title}</h3>
        <p style={{ margin: '0 0 16px', color: '#666' }}>{content}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={handleCancel}>取消</button>
          <button onClick={handleConfirm} style={{ color: '#d0021b' }}>
            确认
          </button>
        </div>
      </div>
    </div>
  );
};

export default NiceModal.create(MyConfirmModal);
