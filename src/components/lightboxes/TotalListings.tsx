import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";

// Props allow you to pass in the user's total listing count
interface TotalListingsProps {
  total: number;
}

const TotalListings: React.FC<TotalListingsProps> = ({ total }) => {
  const navigate = useNavigate();

  return (
    <Card
      onClick={() => navigate("/mylistings")}
      className="cursor-pointer hover:shadow-xl transition-all duration-200 bg-white border border-gray-200"
    >
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-gray-800">
          Total Listings
        </CardTitle>
      </CardHeader>

      <CardContent>
        <p className="text-4xl font-bold text-blue-600">{total}</p>
        <p className="text-sm text-gray-500 mt-1">Click to manage listings</p>
      </CardContent>
    </Card>
  );
};

export default TotalListings;
