import { useState } from "react";
import { useNavigate } from "react-router-dom";
import LoadingCard from "../components/LoadingCard/LoadingCard";
import { LoadingCardContext } from "./LoadingCardContext";

export function LoadingCardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isVisible, setIsVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [detailsUrl, setDetailsUrl] = useState<string>("");
  const navigate = useNavigate();

  const onStartLoading = () => {
    setIsLoading(true);
    setIsVisible(true);
  };
  const onStopLoading = (detailUrls: string) => {
    setIsLoading(false);
    setDetailsUrl(detailUrls);
  };
  const onCloseCard = () => {
    setIsVisible(false);
    setDetailsUrl("");
  };

  return (
    <LoadingCardContext.Provider value={{ onStartLoading, onStopLoading }}>
      {children}

      {isVisible &&
        LoadingCard({
          isLoading: isLoading,
          onClose: onCloseCard,
          onViewDetails: () => {
            console.log("View details:", detailsUrl);
            navigate(detailsUrl);
            onCloseCard();
          },
        })}
    </LoadingCardContext.Provider>
  );
}
export default LoadingCardProvider;
