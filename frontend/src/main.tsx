import Public, { sections } from "./features/Public";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { Home } from "./features/home/Home";
import "@fontsource-variable/manrope/index.css";
import "./styles.scss";
import "./studio.scss";
import "./ascent.scss";
import "./guide.scss";
import "./finish.scss";
import "./platform.scss";
const router = createBrowserRouter([
  ...sections.map(([slug]) => ({ path: "/" + slug, Component: Public })),
  { path: "/", Component: Home },
  {
    path: "*",
    lazy: async () => ({ Component: (await import("./Portal")).default }),
    errorElement: (
      <main>
        Unable to load this page. <a href="/">Return home</a>
      </main>
    ),
  },
]);
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <RouterProvider router={router} />
  </QueryClientProvider>,
);
