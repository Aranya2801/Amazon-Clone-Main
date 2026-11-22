// Catalogue data. Everything is static so the project runs without a backend.
// `sub` is a finer-grained department used by the search category dropdown.

const CATEGORIES = [
  { id: 'electronics', name: 'Electronics', badge: 'Up to 60% off', img: 'assets/img/phone.jpg' },
  { id: 'fashion', name: 'Fashion', badge: 'Trending Now', img: 'assets/img/womens-fashion.jpg' },
  { id: 'home', name: 'Home & Kitchen', badge: 'New Arrivals', img: 'assets/img/home-desk.jpg' },
  { id: 'beauty', name: 'Beauty & Health', badge: 'Best Sellers', img: 'assets/img/makeup.jpg' },
  { id: 'books', name: 'Books', badge: 'Prime Reading',
    img: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&h=260&fit=crop&auto=format' },
  { id: 'sports', name: 'Sports & Fitness', badge: 'Top Picks',
    img: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=260&fit=crop&auto=format' },
  { id: 'toys', name: 'Toys & Games', badge: 'Kids Love', img: 'assets/img/toys.jpg' },
  { id: 'grocery', name: 'Grocery & Gourmet', badge: 'Fresh Deals',
    img: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&h=260&fit=crop&auto=format' },
];

const PRODUCTS = [
  { id: 1, category: 'electronics', sub: 'audio', brand: 'Apple', name: 'Apple AirPods Pro (2nd Gen) with Active Noise Cancellation, MagSafe Case',
    price: 24900, originalPrice: 29900, rating: 4.8, reviews: 12847, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1606841837239-c5a1a4a07af7?w=400&h=400&fit=crop&auto=format',
    features: ['Active Noise Cancellation', 'Adaptive Transparency', 'Personalized Spatial Audio', 'Up to 30 hours battery', 'H2 chip'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 2, category: 'electronics', sub: 'mobiles', brand: 'Samsung', name: 'Samsung Galaxy S24 Ultra 5G - 200MP Camera, AI Features, 12GB RAM, 256GB',
    price: 129999, originalPrice: 154999, rating: 4.7, reviews: 8934, badge: 'new', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=400&h=400&fit=crop&auto=format',
    features: ['200MP Camera System', 'Snapdragon 8 Gen 3', 'S Pen Included', '5000mAh Battery', 'IP68 Rating'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 3, category: 'electronics', sub: 'audio', brand: 'Sony', name: 'Sony WH-1000XM5 Wireless Noise Cancelling Headphones with 30-Hour Battery',
    price: 26990, originalPrice: 34990, rating: 4.9, reviews: 21043, badge: 'top', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop&auto=format',
    features: ['Industry-leading ANC', '30hr Battery Life', 'Multipoint Connection', 'LDAC Hi-Res Audio', 'Speak-to-Chat'],
    delivery: 'FREE delivery in 2 days' },
  { id: 4, category: 'electronics', sub: 'computers', brand: 'Apple', name: 'MacBook Air M3 13-inch - 8GB RAM, 256GB SSD, 18-Hour Battery Life',
    price: 114900, originalPrice: 124900, rating: 4.8, reviews: 5632, badge: 'new', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&h=400&fit=crop&auto=format',
    features: ['Apple M3 Chip', '18-Hour Battery', 'Liquid Retina Display', 'MagSafe Charging', 'Fanless Design'],
    delivery: 'FREE delivery in 2 days' },
  { id: 5, category: 'electronics', sub: 'audio', brand: 'boAt', name: 'boAt Rockerz 550 Bluetooth Headphones - 20hr Playback, Built-in Mic',
    price: 1299, originalPrice: 3990, rating: 4.1, reviews: 89234, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&h=400&fit=crop&auto=format',
    features: ['20hr Playback', 'Foldable Design', 'Immersive Bass', 'Call Controls', '40mm Drivers'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 6, category: 'electronics', sub: 'computers', brand: 'Logitech', name: 'Logitech MX Master 3S Wireless Mouse - 8K DPI, Silent Clicks, USB-C',
    price: 9995, originalPrice: 12995, rating: 4.7, reviews: 4521, badge: 'top', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400&h=400&fit=crop&auto=format',
    features: ['8000 DPI Sensor', 'Silent Clicks', 'USB-C Charging', 'Multi-device Support', 'MagSpeed Scroll'],
    delivery: 'FREE delivery in 2 days' },
  { id: 7, category: 'fashion', sub: 'clothing', brand: "Levi's", name: "Levi's Men's 511 Slim Fit Jeans - Premium Denim, Multiple Colors",
    price: 2249, originalPrice: 3999, rating: 4.5, reviews: 34521, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&h=400&fit=crop&auto=format',
    features: ['Slim Fit', '98% Cotton 2% Elastane', 'Machine Washable', 'Classic 5-pocket', 'Zip Fly'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 8, category: 'fashion', sub: 'footwear', brand: 'Nike', name: 'Nike Air Max 270 Running Shoes - Breathable, Lightweight',
    price: 8995, originalPrice: 12495, rating: 4.6, reviews: 18743, badge: 'top', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop&auto=format',
    features: ['Air Max Cushioning', 'Mesh Upper', 'Rubber Outsole', 'Foam Midsole', 'Sizes 6-13'],
    delivery: 'FREE delivery in 2 days' },
  { id: 9, category: 'home', sub: 'kitchen', brand: 'Instant Pot', name: 'Instant Pot Duo 7-in-1 Electric Pressure Cooker - 5.7L, 14 Programs',
    price: 7999, originalPrice: 12995, rating: 4.7, reviews: 67234, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1585515320310-259814833e62?w=400&h=400&fit=crop&auto=format',
    features: ['7-in-1 Multifunctional', '14 Smart Programs', 'Stainless Steel', 'Safety Certified', '5.7L Capacity'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 10, category: 'home', sub: 'appliances', brand: 'Dyson', name: 'Dyson V15 Detect Absolute Cordless Vacuum - Laser Detection, 60 min Runtime',
    price: 52900, originalPrice: 64900, rating: 4.8, reviews: 9231, badge: 'new', prime: true, stock: 'Only 5 left',
    img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop&auto=format',
    features: ['Laser Detect Technology', '60 min Runtime', 'HEPA Filtration', 'LCD Screen', '230 AW Suction'],
    delivery: 'FREE delivery in 3 days' },
  { id: 11, category: 'beauty', sub: 'makeup', brand: 'Maybelline', name: 'Maybelline Fit Me Matte+Poreless Foundation - SPF 22, 30ml, 40 Shades',
    price: 499, originalPrice: 799, rating: 4.3, reviews: 43211, badge: 'top', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=400&h=400&fit=crop&auto=format',
    features: ['SPF 22 Protection', 'Pore Minimizing', '40 Shades', 'Lightweight Formula', 'Oil Control'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 12, category: 'beauty', sub: 'skincare', brand: 'The Ordinary', name: 'The Ordinary Niacinamide 10% + Zinc 1% Serum - 30ml, Anti-Blemish',
    price: 890, originalPrice: 1290, rating: 4.6, reviews: 28934, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=400&h=400&fit=crop&auto=format',
    features: ['10% Niacinamide', 'Reduces Blemishes', 'Minimizes Pores', 'Vegan Formula', 'All Skin Types'],
    delivery: 'FREE delivery in 2 days' },
  { id: 13, category: 'sports', sub: 'fitness', brand: 'Boldfit', name: 'Premium Yoga Mat 6mm TPE Non-Slip - Eco-Friendly with Carry Strap',
    price: 999, originalPrice: 2499, rating: 4.4, reviews: 12765, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400&h=400&fit=crop&auto=format',
    features: ['6mm Thick', 'Non-Slip Surface', 'Eco-Friendly TPE', 'Carry Strap Included', '183x61cm Size'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 14, category: 'sports', sub: 'nutrition', brand: 'MuscleBlaze', name: 'MuscleBlaze Biozyme Performance Whey Protein - 2kg, Rich Chocolate',
    price: 3099, originalPrice: 5499, rating: 4.5, reviews: 22341, badge: 'top', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=400&h=400&fit=crop&auto=format',
    features: ['25g Protein per Serving', 'Enhanced Absorption', 'No Banned Substances', 'Rich Chocolate', 'FSSAI Certified'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 15, category: 'books', sub: 'books', brand: 'Penguin', name: 'Atomic Habits - Tiny Changes, Remarkable Results by James Clear',
    price: 399, originalPrice: 799, rating: 4.9, reviews: 156743, badge: 'top', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=400&fit=crop&auto=format',
    features: ['Bestseller', '320 Pages', 'Paperback', 'James Clear', 'Self Development'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 16, category: 'toys', sub: 'toys', brand: 'LEGO', name: 'LEGO Technic Bugatti Chiron - 3599 Pieces, 1:8 Scale, Age 16+',
    price: 27999, originalPrice: 34999, rating: 4.9, reviews: 8923, badge: 'new', prime: true, stock: 'Only 3 left',
    img: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=400&h=400&fit=crop&auto=format',
    features: ['3599 Pieces', '1:8 Scale Model', 'Working Transmission', 'Steering Mechanism', "Collector's Item"],
    delivery: 'FREE delivery in 2 days' },

  // These used to live in a separate DEALS array with ids 101-106 that didn't
  // exist in the catalogue, so they couldn't be opened or added to the cart.
  { id: 17, category: 'electronics', sub: 'tv', brand: 'Amazon', name: 'Fire TV Stick 4K Max - Wi-Fi 6E, Alexa Voice Remote, Dolby Vision',
    price: 2799, originalPrice: 5999, rating: 4.5, reviews: 54210, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829e1?w=400&h=400&fit=crop&auto=format',
    features: ['4K Ultra HD Streaming', 'Wi-Fi 6E Support', 'Alexa Voice Remote', 'Dolby Vision & Atmos', '16GB Storage'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 18, category: 'electronics', sub: 'smart-home', brand: 'Amazon', name: 'Echo Dot (5th Gen) Smart Speaker with Alexa - Improved Bass',
    price: 3999, originalPrice: 7499, rating: 4.6, reviews: 38211, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1543512214-318c7553f230?w=400&h=400&fit=crop&auto=format',
    features: ['Alexa Built-in', 'Improved Bass', 'Temperature Sensor', 'Smart Home Hub', 'Wi-Fi & Bluetooth'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 19, category: 'electronics', sub: 'audio', brand: 'Realme', name: 'Realme Buds Air 5 Pro TWS Earbuds - 50dB ANC, 40hr Playback',
    price: 1999, originalPrice: 4999, rating: 4.2, reviews: 15402, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=400&h=400&fit=crop&auto=format',
    features: ['50dB Active Noise Cancellation', '40hr Total Playback', 'LDAC Support', 'Dual Device Connection', 'IPX5 Water Resistant'],
    delivery: 'FREE delivery in 2 days' },
  { id: 20, category: 'home', sub: 'appliances', brand: 'Philips', name: 'Philips AC1215 Air Purifier - HEPA Filter, Removes 99.97% Allergens',
    price: 8999, originalPrice: 17999, rating: 4.4, reviews: 9876, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=400&h=400&fit=crop&auto=format',
    features: ['True HEPA Filter', 'Covers up to 36 sq.m', 'PM2.5 Sensor', 'Sleep Mode', 'Filter Change Alert'],
    delivery: 'FREE delivery in 3 days' },
  { id: 21, category: 'electronics', sub: 'mobiles', brand: 'OnePlus', name: 'OnePlus Nord CE 3 Lite 5G - 108MP Camera, 8GB RAM, 128GB',
    price: 15999, originalPrice: 21999, rating: 4.3, reviews: 61234, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&h=400&fit=crop&auto=format',
    features: ['108MP Main Camera', '67W SUPERVOOC Charging', '5000mAh Battery', '120Hz Display', '5G Ready'],
    delivery: 'FREE delivery Tomorrow' },
  { id: 22, category: 'electronics', sub: 'audio', brand: 'JBL', name: 'JBL Flip 6 Portable Bluetooth Speaker - Waterproof, 12hr Playtime',
    price: 8999, originalPrice: 14999, rating: 4.7, reviews: 11873, badge: 'deal', prime: true, stock: 'In Stock',
    img: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&h=400&fit=crop&auto=format',
    features: ['IP67 Waterproof', '12 Hours Playtime', 'PartyBoost', 'Racetrack Driver', 'USB-C Charging'],
    delivery: 'FREE delivery in 2 days' },
];

// discount % was hardcoded per product before and drifted from the actual
// prices in a couple of places, so derive it instead.
PRODUCTS.forEach(p => {
  p.discount = p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0;
});

// Lightning deals point at catalogue ids. `claimed` is just for the progress bar.
const DEALS = [
  { productId: 17, claimed: 73 },
  { productId: 18, claimed: 89 },
  { productId: 19, claimed: 62 },
  { productId: 20, claimed: 45 },
  { productId: 21, claimed: 38 },
  { productId: 22, claimed: 67 },
];

const REVIEWS = [
  { name: 'Priya Sharma', initials: 'PS', product: 'Sony WH-1000XM5', rating: 5,
    text: 'Absolutely incredible headphones! The noise cancellation is so good I forgot I was on a crowded metro. Battery life is exceptional.', date: '3 days ago' },
  { name: 'Rahul Verma', initials: 'RV', product: 'Instant Pot Duo', rating: 5,
    text: 'Changed how I cook completely. Makes biryani in 20 minutes, dal in 10. Very easy to clean too.', date: '1 week ago' },
  { name: 'Ananya Das', initials: 'AD', product: 'Atomic Habits', rating: 5,
    text: "Already implemented 3 habits and I'm seeing real results. James Clear writes very practically.", date: '2 weeks ago' },
  { name: 'Karthik Nair', initials: 'KN', product: 'Apple AirPods Pro', rating: 4,
    text: 'Great sound quality and ANC. Fit is comfortable for long hours. Only wish the case was smaller.', date: '5 days ago' },
  { name: 'Deepika Roy', initials: 'DR', product: 'The Ordinary Serum', rating: 5,
    text: "Cleared up my skin within 3 weeks. The price is unbelievably low for the quality.", date: '1 week ago' },
  { name: 'Amit Kumar', initials: 'AK', product: 'Nike Air Max 270', rating: 5,
    text: 'Very comfortable for daily use and jogging. Cushioning is top-notch. Delivery was super fast!', date: '4 days ago' },
];

const SEARCH_SUGGESTIONS = [
  'iPhone 15', 'Samsung Galaxy S24', 'Laptop', 'Headphones', 'Smart TV',
  'Air Fryer', 'Running Shoes', 'Protein Powder', 'Yoga Mat', 'Books',
  'Perfume', 'Face Serum', 'LEGO', 'Gaming Chair', 'Bluetooth Speaker',
  'Mixer Grinder', 'Coffee Maker', 'Sunglasses', 'Watch', 'Backpack',
];

function getProduct(id) {
  return PRODUCTS.find(p => p.id === Number(id));
}

if (typeof module !== 'undefined') {
  module.exports = { CATEGORIES, PRODUCTS, DEALS, REVIEWS, SEARCH_SUGGESTIONS, getProduct };
}
