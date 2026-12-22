import useDocumentTitle from "../hooks/useDocumentTitle";

const AboutUs = () => {
  useDocumentTitle("About us");
  return (
    <div className="max-w-4xl mx-auto p-6 text-gray-800">
      <h1 className="text-3xl font-bold mb-4 text-blue-800">About Maheshwari Computer Services</h1>

      <p className="mb-4">
        At <strong>Maheshwari Computer Services</strong>, we specialize in providing budget-friendly, high-quality, <strong>new-like refurbished laptops</strong> for everyday users. Whether you&apos;re a student, a business professional, or just looking for an affordable yet powerful machine — we’ve got the right system for you.
      </p>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Our Founding Story</h2>
      <p className="mb-4">
        Established in <strong>1997</strong>, our journey began when the founder, a determined individual from the Maheshwari community, left his hometown and family behind to build something meaningful. With sheer determination, he set up successful shops in multiple locations before finally settling in <strong>Kankroli</strong>. Since then, Maheshwari Computer Services has become a name trusted by thousands.
      </p>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Our Mission & Vision</h2>
      <p className="mb-4">
        Our mission is to <strong>make laptops accessible to everyone</strong> — by offering reliable systems at the most competitive prices. We envision a future where no student or small business has to compromise on performance due to high prices. Quality tech should be within everyone&apos;s reach.
      </p>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Meet the Owner</h2>
      <p className="mb-4">
        Our store is proudly run by a passionate entrepreneur from the Maheshwari community, now 50 years old, with decades of hands-on experience in the tech retail industry. The wisdom and dedication that built this business continue to guide every sale and service we offer.
      </p>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Who We Serve</h2>
      <p className="mb-4">
        Our typical customers are <strong>budget-conscious buyers</strong>, students, freelancers, and small business owners looking for powerful machines without breaking the bank. We proudly sell <strong>new-like refurbished laptops</strong> that are tested and ready to perform.
      </p>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Why Choose Us?</h2>
      <ul className="list-disc list-inside mb-4">
        <li>Affordable laptops that feel like new</li>
        <li>Genuine testing & warranty as provided with the product</li>
        <li>Exceptional <strong>after-sales support</strong></li>
        <li>Nationwide service across <strong>all over India</strong></li>
      </ul>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Warranty & Support</h2>
      <p className="mb-4">
        We provide <strong>warranty and support</strong> as available with the product. Each laptop goes through quality checks to ensure it’s ready for use — with the same confidence as buying a new one.
      </p>

      <h2 className="text-2xl font-semibold mt-6 mb-2">Get in Touch</h2>
      <p className="mb-4">
        Not sure what laptop suits your needs? <strong>Call us</strong> and we’ll help you decide the best option for your budget and use case. Your satisfaction is our priority.
      </p>

      <div className="mt-6">
        <p><strong>📍 Serving:</strong> All over India</p>
        <p><strong>📞 Call Us:</strong> 9414173244</p>
        
      </div>
    </div>
  );
};

export default AboutUs;
