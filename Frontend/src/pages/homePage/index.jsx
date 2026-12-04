import Banner from "../../components/banner";
import CategorySection from "../../components/categorySection";
import ProductSection from "../../components/productSection";
import PaddleFinderPromo from "../../components/paddleFinderPromo";
import BrandSection from "../../components/brandSection";

function HomePage() {
  return (
    <>
      <Banner />
      <CategorySection />
      <PaddleFinderPromo />
      <ProductSection />
      <BrandSection />
    </>
  );
}

export default HomePage;
