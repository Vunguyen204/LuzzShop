import { Link } from "react-router-dom";
import { useParentCategories } from "../../config/parentCategories";
import "./style.scss";

function CategorySection() {
  const categories = useParentCategories();

  return (
    <section className="category-section">
      <div className="container">
        <h2>Danh mục nổi bật</h2>

        <div className="category-grid">
          {categories.map((item) => (
            <Link
              key={item.category_id}
              to={`/category/${item.slug}`}
              className="category-card"
            >
              <div className="category-content">
                <h3>{item.category_name}</h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export default CategorySection;
