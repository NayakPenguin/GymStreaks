import { renderToString } from "react-dom/server";
import App from "./App";
export { routes, pageMeta, site } from "./content";
export const render = (path: string) => renderToString(<App path={path} />);
