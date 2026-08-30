import FeaturedProducts from "../components/home/FeaturedProducts";
import HeroSection from "../components/home/HeroSection";
import ShopByGender from "../components/home/ShopByGender";

function Home() {
  return (
    <main>
      <HeroSection />
      <ShopByGender />
      <FeaturedProducts />
    </main>
  );
}

export default Home;