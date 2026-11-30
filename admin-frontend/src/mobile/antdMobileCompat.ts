import { unstableSetRender } from 'antd-mobile';
import { createRoot, type Root } from 'react-dom/client';

let patched = false;

type ContainerWithRoot = Element | (DocumentFragment & { _reactRoot?: Root }) | (Element & { _reactRoot?: Root });

/**
 * antd-mobile v5 命令式组件（Toast/Dialog/Modal/ImageViewer）在 React 19 下的适配。
 * 仅在移动端懒加载模块激活时执行一次。
 */
export function ensureAntdMobileReact19Compat(): void {
  if (patched) return;
  patched = true;
  unstableSetRender((node, container) => {
    const target = container as ContainerWithRoot & { _reactRoot?: Root };
    target._reactRoot ||= createRoot(container);
    const root = target._reactRoot;
    root.render(node);
    return async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      root.unmount();
      delete target._reactRoot;
    };
  });
}
