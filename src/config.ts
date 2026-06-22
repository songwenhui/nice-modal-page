import type { NiceModalConfig } from './types';

/**
 * 全局配置。用于解耦原项目对 `@/pureBiz/url` 的 `getCurrentPage` 依赖。
 *
 * 默认 `getPageName` 返回 'default'，即所有弹窗共享同一个隔离实例。
 * 跨端 / 多页面项目可在应用入口注入真实的页面名获取逻辑：
 *
 * ```ts
 * import { configure } from 'nice-modal-page';
 * import { getCurrentPage } from '@/pureBiz/url';
 *
 * configure({ getPageName });
 * ```
 */
const DEFAULT_CONFIG: Required<NiceModalConfig> = {
  getPageName: () => 'default',
};

let currentConfig: Required<NiceModalConfig> = { ...DEFAULT_CONFIG };

/** 更新全局配置（合并） */
export function configure(config: NiceModalConfig): void {
  currentConfig = { ...currentConfig, ...config };
}

/** 读取当前配置 */
export function getConfig(): Required<NiceModalConfig> {
  return currentConfig;
}

/** 获取当前页面名（页面级隔离的 key） */
export function getPageName(): string {
  return currentConfig.getPageName();
}

/** 重置为默认配置（主要用于测试） */
export function resetConfig(): void {
  currentConfig = { ...DEFAULT_CONFIG };
}
