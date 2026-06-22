import React, { useState } from 'react';

import NiceModal from '../src';
import MyConfirmModal from './MyConfirmModal';

export default function App() {
  // 获取当前页面（默认 'default'）的隔离实例
  const NiceModalIsolate = NiceModal.useIsolateProvider();
  const [result, setResult] = useState<string>('（未调用）');

  const handleShow = async () => {
    try {
      // show 返回 Promise，结果由弹窗内 modal.resolve 回传
      const res = await NiceModalIsolate.show(MyConfirmModal, {
        title: '确认删除？',
        content: '该操作不可撤销',
      });
      setResult(`confirmed = ${res.confirmed}`);
    } catch (e) {
      setResult(`rejected: ${JSON.stringify(e)}`);
    }
  };

  return (
    <NiceModalIsolate.Provider>
      <div style={{ padding: 24, fontFamily: 'sans-serif' }}>
        <h2>nice-modal-page 示例</h2>
        <button onClick={handleShow}>弹出确认框</button>
        <p>结果：{result}</p>
      </div>
    </NiceModalIsolate.Provider>
  );
}
