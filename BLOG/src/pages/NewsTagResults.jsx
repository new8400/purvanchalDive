import { memo } from "react";
import { useParams } from "react-router-dom";
import Home from "../component/home";

function NewsTagResults() {
  const { tag } = useParams();

  return <Home key={tag} tagView />;
}

export default memo(NewsTagResults);
