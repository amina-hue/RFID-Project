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
import Journal from "./pages/Journal";
import JournalProf from "./pages/JournalProf";
import JournalLive from "./pages/JournalLive";
import Placeholder from "./pages/Placeholder";
import VueEnsemble from "./pages/VueEnsemble";
import Statistiques from "./pages/Statistiques";
import Utilisateurs from "./pages/Utilisateurs";
import Salles from "./pages/Salles";
import RequireAuth from "./auth/RequireAuth";
import LoginPage from "./pages/Login/LoginPage";
import ChoixRole from "./pages/Login/ChoixRole";
import Bienvenue from "./pages/Login/Bienvenue";
import ChangerMotDePasse from "./pages/Login/ChangerMotDePasse";
import Comptes from "./pages/Comptes";

export default function App() {
  return (
    <Routes>
      {/* Connexion */}
      <Route path="connexion" element={<LoginPage />} />
      <Route path="connexion/role" element={<ChoixRole />} />
      <Route path="connexion/bienvenue" element={<Bienvenue />} />
      <Route path="connexion/mot-de-passe" element={<ChangerMotDePasse />} />

      {/* Vue enseignant : avec sidebar */}
    <Route element={<RequireAuth roles={["enseignant"]} />}>
      <Route element={<AppLayout />}>
        <Route path="prof" element={<JournalProf />} />
      </Route>
    </Route>

      {/* Tableau de bord administrateur */}
      <Route element={<RequireAuth roles={["admin"]} />}>
      <Route element={<AppLayout />}>
        {/* <Route index element={<Placeholder />} /> */}
        <Route index element={<VueEnsemble />} />
        {/* <Route path="journal" element={<Journal />} /> */}
        <Route path="journal" element={<JournalLive />} />
        {/* {["statistiques", "utilisateurs", "salles"].map((p) => (
          <Route key={p} path={p} element={<Placeholder />} />
        ))} */}

        <Route path="statistiques" element={<Statistiques />} />
<Route path="utilisateurs" element={<Utilisateurs />} />
        <Route path="salles" element={<Salles />} />
        <Route path="comptes" element={<Comptes />} />
      </Route>
      </Route>
    </Routes>
  );
}
