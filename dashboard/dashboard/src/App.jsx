// import { Routes, Route, Navigate } from "react-router-dom";
// import AppLayout from "./layout/AppLayout";
// import Journal from "./pages/Journal";
// import Placeholder from "./pages/Placeholder";

// export default function App() {
//   return (
//     <Routes>
//       {/* <Route element={<AppLayout />}>
//         <Route index element={<Navigate to="/journal" replace />} />
//         <Route path="journal" element={<Journal />} />
//         {["statistiques", "utilisateurs", "salles"].map((p) => (
//           <Route key={p} path={p} element={<Placeholder />} />
//         ))}
//       </Route> */}
//       <Routes>
//   <Route element={<AppLayout />}>
//     <Route index element={<Placeholder />} />
//     <Route path="journal" element={<Journal />} />
//     {["statistiques", "utilisateurs", "salles"].map((p) => (
//       <Route key={p} path={p} element={<Placeholder />} />
//     ))}
//   </Route>
// </Routes>
//     </Routes>
//   );
// }


import { Routes, Route } from "react-router-dom";
import AppLayout from "./layout/AppLayout";
import JournalLive from "./pages/JournalLive";
import Placeholder from "./pages/Placeholder";
import VueEnsemble from "./pages/VueEnsemble";
import Statistiques from "./pages/Statistiques";

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        {/* <Route index element={<Placeholder />} /> */}
        <Route index element={<VueEnsemble />} />
        {/* <Route path="journal" element={<Journal />} /> */}
        <Route path="journal" element={<JournalLive />} />
        {/* {["statistiques", "utilisateurs", "salles"].map((p) => (
          <Route key={p} path={p} element={<Placeholder />} />
        ))} */}

        <Route path="statistiques" element={<Statistiques />} />
{["utilisateurs", "salles"].map((p) => (
  <Route key={p} path={p} element={<Placeholder />} />
))}
      </Route>
    </Routes>
  );
}
