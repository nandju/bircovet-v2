import { lazy, Suspense, type ComponentType } from "react";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function dynamic(loader: () => Promise<any>, opts?: { loading?: ComponentType; ssr?: boolean }) {
  const L = lazy(async () => {
    const m = await loader();
    return { default: await (m.default ?? m) };
  });
  const Loading = opts?.loading;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function Dynamic(props: any) {
    return <Suspense fallback={Loading ? <Loading /> : null}><L {...props} /></Suspense>;
  };
}
