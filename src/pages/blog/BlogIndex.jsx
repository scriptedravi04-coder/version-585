import React, { useState, useEffect } from "react";
import { Link, useSearchParams, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, BookOpen, ArrowRight, ChevronRight, ChevronLeft, Mail, BadgeCheck, ChevronDown, MapPin, Users, TrendingUp, Sparkles } from "lucide-react";
import { inr, fmtFollowers } from "../../lib/influencerPages"; // v534
import { api } from "../../lib/api";
import { toast } from "sonner";
import { readTime as readTimeOf, FREE_TOOLS, engagementRate, erBenchmark, erVerdict, audienceQuality, applyPageMeta, faqPageLd } from "../../lib/utils"; // v425 (B3) · v529 free tools
import { CardGridSkeleton } from "../../components/common/ContentSkeletons"; // v453: skeleton, not spinner

// v485 (SEO fix): if the list API fails, use the article list the server already put in the page (<noscript>)
export function prerenderedPostList() {
  try {
    if (typeof document === "undefined" || window.location.pathname.replace(/\/+$/, "") !== "/blog") return [];
    const ns = document.querySelector("#root ~ noscript");
    const raw = ns ? ns.textContent || ns.innerHTML : "";
    if (!raw) return [];
    const doc = new DOMParser().parseFromString(raw, "text/html");
    return [...doc.querySelectorAll("li")].map((li) => {
      const a = li.querySelector("a");
      const slug = decodeURIComponent((a?.getAttribute("href") || "").split("/blog/")[1] || "").replace(/\/+$/, "");
      const title = (a?.textContent || "").trim();
      const excerpt = (li.textContent || "").replace(title, "").replace(/^\s*—\s*/, "").trim();
      return slug && title ? { id: `pre-${slug}`, slug, title, excerpt, _prerendered: true } : null;
    }).filter(Boolean);
  } catch { return []; }
}

/** v425 (dev fixes B6): first, last, current ±1, with "…" for gaps — 12+ pages no longer overflow a phone. Pure. */
export function pageList(page, total) {
  const nums = [...new Set([1, page - 1, page, page + 1, total])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out = [];
  nums.forEach((n, i) => { if (i && n - nums[i - 1] > 1) out.push("…"); out.push(n); });
  return out;
}

// v334: the newsletter form is hidden until it saves emails somewhere (store review: no placeholder features).
const SHOW_NEWSLETTER = false;

/** v397: Ybex's own 1200 x 630 cover for posts without one (was an Unsplash beach photo). */
const DEFAULT_BLOG_COVER = "/og-image.jpg";

export default function BlogIndex() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategory = searchParams.get("category") || "all";
  const searchQuery = searchParams.get("search") || "";

  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  // v549 (QA D-06): the page number lives in the URL (?page=2) — it survives reload, Back and sharing.
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  // v549 (QA D-02): always build a FRESH params object — changing the current one in place made the first search
  // update the URL without loading the new results.
  const updateParams = (fn) => setSearchParams((cur) => { const next = new URLSearchParams(cur); fn(next); return next; });
  const setPage = (v) => updateParams((p) => { const n = typeof v === "function" ? v(page) : v; if (n > 1) p.set("page", String(n)); else p.delete("page"); });
  const [totalPages, setTotalPages] = useState(1);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  // Auto-carousel state for top big featured hero
  const [currentHeroIndex, setCurrentHeroIndex] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);

  // Founders corner carousel/pagination index
  const [foundersPage, setFoundersPage] = useState(0);

  // Set document title
  useEffect(() => {
    document.title = "Ybex Journal — Creator Economy & Influencer Marketing";
  }, []);

  // Fetch categories
  useEffect(() => {
    api
      .get("/blog/categories")
      .then((res) => {
        if (Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch((err) => console.warn("[BlogIndex categories]", err));
  }, []);

  // Fetch Posts
  // v332: a failed load said "No articles found"; now it says so and offers Try again.
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const reqRef = React.useRef(0); // v549 (QA D-03): only the newest request may change what's shown
  useEffect(() => {
    const myReq = ++reqRef.current;
    setLoading(true);
    setLoadFailed(false);
    const params = {
      page,
      limit: 15
    };
    if (activeCategory !== "all") params.category = activeCategory;
    if (searchQuery) params.search = searchQuery;

    api
      .get("/blog/posts", { params })
      .then((res) => {
        if (myReq !== reqRef.current) return; // an older search answered late — ignore it
        if (res.data?.posts) {
          setPosts(res.data.posts);
          setTotalPages(res.data.totalPages || 1);
        }
      })
      .catch((err) => {
        if (myReq !== reqRef.current) return;
        console.error("[BlogIndex posts error]", err);
        const pre = page === 1 && activeCategory === "all" && !searchQuery ? prerenderedPostList() : []; // v485
        if (pre.length) setPosts(pre);
        else { setPosts([]); setLoadFailed(true); } // v549 (QA D-04): don't leave the previous search's results under a failed one
      })
      .finally(() => {
        if (myReq === reqRef.current) setLoading(false);
      });
  }, [activeCategory, searchQuery, page, reloadKey]);

  // Featured hero posts (featured ones or top 5)
  // v425 (dev fixes B2): every list is built from what the one above left — a post shows once per page, not 3–4 times
  const { featuredPosts, latestPosts, foundersPosts, explorePosts } = React.useMemo(() => {
    const list = Array.isArray(posts) ? posts : [];
    const used = new Set();
    const take = (src, n) => { const out = src.filter((p) => !used.has(p.id)).slice(0, n); out.forEach((p) => used.add(p.id)); return out; };
    const featured = take(list.some((p) => p.is_featured) ? list.filter((p) => p.is_featured) : list, 5);
    const latest = take(list, 5);
    const founders = take(list, 6);
    return { featuredPosts: featured, latestPosts: latest, foundersPosts: founders, explorePosts: list.filter((p) => !used.has(p.id)) };
  }, [posts]);
  const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const heroTouchTimer = React.useRef(null);

  // Auto-slide effect for big hero post (5 seconds per slide)
  useEffect(() => {
    // v425 (B4): no auto-slide with reduced motion, or while a finger is on it (phones have no hover), or in a hidden tab
    if (reduceMotion || featuredPosts.length <= 1 || isHeroHovered) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setCurrentHeroIndex((prev) => (prev + 1) % featuredPosts.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [featuredPosts.length, isHeroHovered, reduceMotion]);
  useEffect(() => () => clearTimeout(heroTouchTimer.current), []);


  const handleCategoryClick = (catName) => {
    updateParams((p) => {
      p.delete("page");
      if (catName === "all" || catName === "All") p.delete("category");
      else p.set("category", catName);
    });
  };
  // v549 (QA D-05): "View All Articles" clears the search AND the topic and goes back to page 1.
  const showAllArticles = () => updateParams((p) => { p.delete("page"); p.delete("category"); p.delete("search"); });

  const handleSearch = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const val = form.elements.search.value.trim();
    updateParams((p) => {
      p.delete("page");
      if (val) p.set("search", val);
      else p.delete("search");
    });
  };

  // v332: no made-up "Aug 10" for posts without a date; Indian format in IST.
  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", timeZone: "Asia/Kolkata" });
  };

  const calculateReadTime = (content) => readTimeOf(content); // v425 (B3): shared with the post page

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    // v333: nothing stores this email yet, so the page no longer says "Subscribed!" (softened, honest).
    toast("The newsletter starts soon — we'll announce it on the Ybex Instagram.");
  };

  return (
    <div className="min-h-screen bg-white text-[var(--text-primary)] w-full">
      {/* Editorial Header Section */}
      <div className="pt-3 sm:pt-4 pb-4 px-4 sm:px-6 lg:px-8 border-b border-[#F0F0F0] bg-white">
        <div className="max-w-none space-y-3.5">
          {/* Top Title & Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#0A0A0A] tracking-tight">
                Our Latest Blog Posts
              </h1>
              <p className="text-xs sm:text-sm text-[#5F6672] max-w-xl">
                Tactics, verified creator benchmarks, and strategic playbooks for modern brands and creators.
              </p>
            </div>

            {/* Quick Search */}
            <form onSubmit={handleSearch} className="relative w-full md:w-80">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F6672]" />
              <input
                key={searchQuery}
                name="search"
                type="text"
                defaultValue={searchQuery}
                placeholder="Search articles, topics..." /* v332: 16px on phones (no iPhone zoom) */
                className="w-full pl-9 pr-11 py-2 rounded-2xl border border-[#E5E5EA] bg-[#F9F9FB] text-base sm:text-xs text-[#0A0A0A] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]/20 transition-all"
              />
              {searchQuery && ( /* v425 (B8): clear the search in one tap */
                <button type="button" aria-label="Clear search" data-testid="blog-search-clear"
                  onClick={() => updateParams((p) => { p.delete("page"); p.delete("search"); })}
                  className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-[#5F6672] hover:text-[#0A0A0A] cursor-pointer">×</button>
              )}
            </form>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-1">
            <button
              onClick={() => handleCategoryClick("all")}
              className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-[#7C3AED] text-white shadow-xs"
                  : "bg-[#F9F9FB] border border-[#E5E5EA] text-[#0A0A0A] hover:bg-[#F2F2F7]"
              }`}
            >
              All Topics
            </button>
            {categories.map((cat) => {
              const isSelected = activeCategory === cat.name;
              return (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryClick(cat.name)}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? "bg-[#7C3AED] text-white shadow-xs"
                      : "bg-[#F9F9FB] border border-[#E5E5EA] text-[#0A0A0A] hover:bg-[#F2F2F7]"
                  }`}
                >
                  <span>{cat.name}</span>
                  {cat.post_count > 0 && (
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        isSelected ? "bg-white/20 text-white" : "bg-black/5 text-[#5F6672]"
                      }`}
                    >
                      {cat.post_count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-none px-4 sm:px-6 lg:px-8 py-6 space-y-10">
        {loading ? (
          <div className="py-8"><CardGridSkeleton count={6} label="Loading articles" /></div>
        ) : loadFailed && posts.length === 0 ? (
          <div className="text-center py-20 bg-[#F9F9FB] rounded-3xl border border-[#E5E5EA] space-y-3">
            <BookOpen size={32} className="mx-auto text-[#5F6672]" />
            <h3 className="text-base font-bold text-[#0A0A0A]">Couldn't load articles</h3>
            <p className="text-xs text-[#5F6672]">Please check your connection and try again.</p>
            <button
              onClick={() => setReloadKey((k) => k + 1)}
              className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition-colors min-h-[40px]"
            >
              Try again
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20 bg-[#F9F9FB] rounded-3xl border border-[#E5E5EA] space-y-3">
            <BookOpen size={32} className="mx-auto text-[#5F6672]" />
            <h3 className="text-base font-bold text-[#0A0A0A]">No articles found</h3>
            <p className="text-xs text-[#5F6672]">Try clearing your search query or selecting another topic.</p>
            <button
              onClick={showAllArticles}
              className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition-colors"
            >
              View All Articles
            </button>
          </div>
        ) : (
          <>
            {/* SECTION 1: TOP HERO SECTION (Auto-scrolling Large Post on Left + "Latest post" on Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              
              {/* LEFT: BIG FEATURED POST (Auto-scrolling Carousel Banner)
                  v397 (Ravi): covers are 1200 x 630 — the image sits in a 40:21 box (nothing cut off) and the title is
                  BELOW the image, not on top of it (the cover's own text and the title used to collide). */}
              <div
                className="lg:col-span-8 rounded-3xl overflow-hidden shadow-xs border border-[#DDD6FE] bg-white flex flex-col group"
                data-testid="blog-hero"
                onMouseEnter={() => setIsHeroHovered(true)}
                onMouseLeave={() => setIsHeroHovered(false)}
                onTouchStart={() => { clearTimeout(heroTouchTimer.current); setIsHeroHovered(true); }}
                onTouchEnd={() => { clearTimeout(heroTouchTimer.current); heroTouchTimer.current = setTimeout(() => setIsHeroHovered(false), 8000); }}
              >
                {featuredPosts.length > 0 && (
                  <>
                    <Link to={`/blog/${featuredPosts[currentHeroIndex]?.slug}`} className="block relative aspect-[40/21] w-full overflow-hidden bg-[#F5F0FF]">
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={featuredPosts[currentHeroIndex]?.id || currentHeroIndex}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.45 }}
                          src={featuredPosts[currentHeroIndex]?.cover_image_url || DEFAULT_BLOG_COVER}
                          alt={featuredPosts[currentHeroIndex]?.title}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      </AnimatePresence>
                    </Link>

                    <div className="p-5 sm:p-6 space-y-2">
                      <Link to={`/blog/${featuredPosts[currentHeroIndex]?.slug}`}>
                        <h2 className="text-xl sm:text-2xl md:text-[26px] font-extrabold text-[#0A0A0A] hover:text-[#7C3AED] transition-colors leading-tight line-clamp-2">
                          {featuredPosts[currentHeroIndex]?.title}
                        </h2>
                      </Link>
                      <div className="flex items-center gap-2 text-xs text-[#5F6672] font-medium">
                        <span>{formatDate(featuredPosts[currentHeroIndex]?.published_at)}</span>
                        <span>•</span>
                        <span>{calculateReadTime(featuredPosts[currentHeroIndex]?.content)}</span>
                      </div>
                      {featuredPosts.length > 1 && ( /* v425 (B4): dots — more slides exist, tap to jump */
                        <div className="flex items-center -ml-3" data-testid="blog-hero-dots">
                          {featuredPosts.map((p, i) => (
                            <button key={p.id || i} type="button" aria-label={`Show post ${i + 1}`} aria-current={i === currentHeroIndex}
                              onClick={() => setCurrentHeroIndex(i)} className="w-11 h-11 flex items-center justify-center cursor-pointer">
                              <span className={`block rounded-full transition-all ${i === currentHeroIndex ? "w-2.5 h-2.5 bg-[#7C3AED]" : "w-2 h-2 bg-[#DDD6FE]"}`} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* RIGHT: "LATEST POST" COMPACT STACK */}
              <div className="lg:col-span-4 rounded-3xl bg-white border border-[#E5E5EA] p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0A0A0A] tracking-tight pb-2.5 mb-1 border-b border-[#F0F0F0] flex items-center justify-between">
                    <span>Latest Posts</span>
                    <span className="text-[10px] font-bold text-[#7C3AED] bg-[#F5F0FF] px-2 py-0.5 rounded-full border border-[#DDD6FE]">
                      Fresh Releases
                    </span>
                  </h3>

                  <div className="divide-y divide-[#F5F5F7]">
                    {latestPosts.map((post) => (
                      <Link
                        key={post.id}
                        to={`/blog/${post.slug}`}
                        className="group flex items-start gap-3 py-2.5 first:pt-1 last:pb-1 transition-all"
                      >
                        {/* v397: landscape thumbnail in the covers' own 1200 x 630 shape (a square showed only the middle) */}
                        <div className="w-28 aspect-[40/21] rounded-lg bg-[#F9F9FB] border border-[#E5E5EA] overflow-hidden flex-shrink-0 relative">
                          {post.cover_image_url ? (
                            <img
                              src={post.cover_image_url}
                              alt={post.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#F5F0FF] text-[#7C3AED]">
                              <BookOpen size={16} className="opacity-40" />
                            </div>
                          )}
                        </div>

                        {/* Text Information */}
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <h4 className="text-xs font-bold text-[#0A0A0A] group-hover:text-[#7C3AED] transition-colors leading-snug line-clamp-2">
                            {post.title}
                          </h4>
                          <div className="text-[10px] text-[#8E8E93] flex items-center gap-1 font-medium">
                            <span>{formatDate(post.published_at)}</span>
                            <span>•</span>
                            <span className="text-[#7C3AED] font-semibold">{post.category || "General"}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#F0F0F0]">
                  <Link
                    to="/blog"
                    onClick={() => {
                      searchParams.delete("category");
                      searchParams.delete("search");
                      setSearchParams(searchParams);
                    }}
                    className="w-full py-2 rounded-xl bg-[#F5F0FF] hover:bg-[#EDE9FE] text-[#7C3AED] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-[#DDD6FE]"
                  >
                    View All Archives <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

            </div>

            {/* SECTION 2: FOUNDERS CORNER */}
            <div className={`space-y-4 pt-2 ${foundersPosts.length ? "" : "hidden"}`}>{/* v425: empty after de-dup → hidden */}
              {/* Section Header with Left/Right Arrows */}
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-[#0A0A0A] tracking-tight">
                    Founders corner
                  </h3>
                  <p className="text-xs text-[#5F6672]">
                    Curated playbooks and strategic essays for scaling creator partnerships.
                  </p>
                </div>

                {/* Left/Right Pagination Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFoundersPage((prev) => Math.max(0, prev - 1))}
                    disabled={foundersPage === 0}
                    aria-label="Previous articles"
                    className="w-11 h-11 rounded-full border border-[#E5E5EA] bg-white hover:bg-[#F5F0FF] hover:text-[#7C3AED] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#0A0A0A] transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() =>
                      setFoundersPage((prev) =>
                        prev + 3 < foundersPosts.length ? prev + 1 : prev
                      )
                    }
                    disabled={foundersPage + 3 >= foundersPosts.length}
                    aria-label="Next articles"
                    className="w-11 h-11 rounded-full border border-[#E5E5EA] bg-white hover:bg-[#F5F0FF] hover:text-[#7C3AED] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-[#0A0A0A] transition-colors cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* 3-Column Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {foundersPosts
                  .slice(foundersPage * 3, foundersPage * 3 + 3)
                  .map((post) => (
                    <Link
                      key={post.id}
                      to={`/blog/${post.slug}`}
                      className="group flex flex-col justify-between bg-white rounded-2xl border border-[#E5E5EA] overflow-hidden hover:border-[#DDD6FE] hover:shadow-xs transition-all duration-300 p-4 space-y-3"
                    >
                      {/* Image Frame */}
                      <div className="aspect-[40/21] w-full rounded-xl overflow-hidden bg-[#F9F9FB] border border-[#F0F0F0] relative">
                        {post.cover_image_url ? (
                          <img
                            src={post.cover_image_url}
                            alt={post.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#F5F0FF] text-[#7C3AED]">
                            <BookOpen size={24} className="opacity-40" />
                          </div>
                        )}
                      </div>

                      {/* Content Section */}
                      <div className="space-y-2 flex-1 flex flex-col justify-between">
                        <div className="space-y-1.5">
                          {/* Category with Color Dot */}
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#7C3AED]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                            <span>{post.category || "Strategy"}</span>
                          </div>

                          {/* Post Title */}
                          <h4 className="text-sm sm:text-base font-bold text-[#0A0A0A] group-hover:text-[#7C3AED] transition-colors leading-snug line-clamp-2">
                            {post.title}
                          </h4>

                          {/* Excerpt */}
                          {post.excerpt && (
                            <p className="text-xs text-[#5F6672] leading-relaxed line-clamp-2">
                              {post.excerpt}
                            </p>
                          )}
                        </div>

                        {/* Date & Read Time */}
                        <div className="pt-2 border-t border-[#F5F5F7] text-[11px] text-[#8E8E93] flex items-center gap-1.5 font-medium">
                          <span>{formatDate(post.published_at)}</span>
                          <span>•</span>
                          <span>{calculateReadTime(post.content)}</span>
                        </div>
                      </div>
                    </Link>
                  ))}
              </div>
            </div>

            {/* SECTION 3: ALL ARTICLES CATALOGUE */}
            <div className={`space-y-4 pt-4 border-t border-[#F0F0F0] ${explorePosts.length ? "" : "hidden"}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-extrabold text-[#0A0A0A] tracking-tight">
                    Explore All Articles
                  </h3>
                  <p className="text-xs text-[#5F6672]">
                    Browse our full library of playbooks, guides, and creator insights.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {explorePosts.map((post) => ( /* v425 (B2): only posts not shown above */
                  <Link
                    key={post.id}
                    to={`/blog/${post.slug}`}
                    className="group bg-white rounded-2xl border border-[#E5E5EA] p-4 flex flex-col justify-between hover:border-[#DDD6FE] hover:shadow-xs transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="aspect-[40/21] w-full rounded-xl overflow-hidden bg-[#F9F9FB] border border-[#F0F0F0]">
                        {post.cover_image_url ? (
                          <img
                            src={post.cover_image_url}
                            alt={post.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#F5F0FF] text-[#7C3AED]">
                            <BookOpen size={24} className="opacity-40" />
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#7C3AED]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                          <span>{post.category || "General"}</span>
                        </div>
                        <h4 className="text-sm font-bold text-[#0A0A0A] group-hover:text-[#7C3AED] transition-colors leading-snug line-clamp-2">
                          {post.title}
                        </h4>
                        {post.excerpt && (
                          <p className="text-xs text-[#5F6672] line-clamp-2 leading-relaxed">
                            {post.excerpt}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 mt-2.5 border-t border-[#F5F5F7] text-[10px] text-[#8E8E93] flex items-center justify-between font-medium">
                      <span>{formatDate(post.published_at)}</span>
                      <span>{calculateReadTime(post.content)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* SECTION 4: PAGINATION CONTROLS */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4 pb-2">
                <button
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  disabled={page === 1}
                  className="w-11 h-11 rounded-full border border-[#E5E5EA] bg-white hover:bg-[#F5F0FF] hover:text-[#7C3AED] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-xs font-bold text-[#0A0A0A] cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>

                {pageList(page, totalPages).map((pageNum, i) => pageNum === "…" ? (
                  <span key={`gap-${i}`} className="w-6 text-center text-xs font-bold text-[#6E6E7A]">…</span>
                ) : (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`w-11 h-11 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      pageNum === page
                        ? "bg-[#7C3AED] text-white shadow-xs"
                        : "bg-white border border-transparent hover:border-[#DDD6FE] text-[#0A0A0A]"
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={page === totalPages}
                  className="w-11 h-11 rounded-full border border-[#E5E5EA] bg-white hover:bg-[#F5F0FF] hover:text-[#7C3AED] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-xs font-bold text-[#0A0A0A] cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {/* SECTION 5: YBEX BRAND NEWSLETTER SUBSCRIPTION BANNER
                v334 (App Store 2.1 — no placeholder features): hidden until the newsletter really exists (the form
                saved nothing and only said "starts soon"). Set SHOW_NEWSLETTER = true when it is wired up. */}
            {SHOW_NEWSLETTER && <div className="rounded-3xl bg-gradient-to-br from-[#F5F0FF] via-white to-[#F5F0FF] border border-[#DDD6FE] text-[#0A0A0A] p-7 sm:p-9 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
              <div className="space-y-2 max-w-lg">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDE9FE] text-[#7C3AED] text-xs font-bold border border-[#DDD6FE]">
                  <Mail size={12} /> YBEX Weekly Digest
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0A0A0A]">
                  Get high-ROI creator strategies delivered to your inbox
                </h3>
                <p className="text-xs text-[#5F6672]">
                  Join marketing leaders, founders and creators reading our teardowns of viral campaigns, payout benchmarks, and creator economy trends.
                </p>
              </div>

              <form onSubmit={handleNewsletterSubmit} className="w-full md:w-auto flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your work email..."
                  required
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD6FE] text-base sm:text-xs text-[#0A0A0A] placeholder-[#9CA3AF] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]/30 min-w-0 sm:min-w-[240px] shadow-xs" /* v332: 16px on phones, no 240px overflow */
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                >
                  <span>Subscribe Free</span> <ArrowRight size={13} />
                </button>
              </form>
            </div>}
          </>
        )}
      </div>
    </div>
  );
}


// ═══ v529 (Ravi, 8 Dec): free tool pages — /tools/engagement-rate-calculator and /tools/fake-follower-checker ═══════════
// A public username (business / creator account) fills the numbers from Instagram (POST instagram/preview, same as sign-up);
// anything else → type the numbers. The maths is in lib/utils (engagementRate / audienceQuality).
const fmtNum = (n) => (n == null || n === "" ? "" : Number(n).toLocaleString("en-IN"));
const toolInput = "w-full h-12 rounded-xl border border-[#E5E2EE] bg-white px-4 text-[15px] outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#7C3AED]/10";

export function FreeToolPage({ tool = "engagement-rate-calculator" }) {
  const t = FREE_TOOLS[tool] || FREE_TOOLS["engagement-rate-calculator"];
  const fake = tool === "fake-follower-checker";
  const other = fake ? FREE_TOOLS["engagement-rate-calculator"] : FREE_TOOLS["fake-follower-checker"];
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [nums, setNums] = useState({ followers: "", likes: "", comments: "", views: "" });
  const [who, setWho] = useState(null);

  useEffect(() => {
    const base = window.location.origin;
    const url = base + t.path;
    return applyPageMeta({
      title: t.title, description: t.description, canonical: url,
      jsonLd: [{ "@context": "https://schema.org", "@type": "WebApplication", name: t.h1, url, applicationCategory: "BusinessApplication", operatingSystem: "Any", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, description: t.description }, faqPageLd(t.faqs)],
    });
  }, [t]);

  const lookUp = async (e) => {
    e?.preventDefault?.();
    const u = String(username || "").trim().replace(/^.*instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?#\s].*$/, "").toLowerCase();
    if (!/^[a-z0-9._]{1,30}$/.test(u)) { setNote("Enter an Instagram username, like @yourname."); return; }
    setBusy(true); setNote(""); setWho(null);
    try {
      const { data } = await api.post("instagram/preview", { username: u });
      const st = data?.stats || {};
      if (!st.followers) throw new Error("none");
      setNums({ followers: st.followers ?? "", likes: st.avg_likes ?? "", comments: st.avg_comments ?? "", views: st.avg_views ?? "" });
      setWho({ username: st.username || u, name: st.name || "", photo: st.photo_url || "" });
    } catch (err) {
      const code = err?.response?.data?.code;
      setNote(code === "NOT_PROFESSIONAL" ? "We can only read public business or creator accounts. Type the numbers below instead."
        : code === "RATE_LIMIT" ? "Too many checks right now. Type the numbers below instead."
        : "Couldn't read this account. Type the numbers from the profile below instead.");
    } finally { setBusy(false); }
  };

  const er = engagementRate(nums.followers, nums.likes, nums.comments);
  const bench = erBenchmark(nums.followers);
  const verdict = erVerdict(er, nums.followers);
  const quality = fake ? audienceQuality(nums) : null;
  const tone = (ok) => (ok ? "text-[#047857]" : "text-[#B45309]");
  const field = (key, label, hint) => (
    <label className="block">
      <span className="text-[13px] font-semibold text-[#3F3D4A]">{label}</span>
      <input className={`${toolInput} mt-1.5`} inputMode="numeric" placeholder={hint} value={nums[key]} data-testid={`tool-${key}`}
        onChange={(e) => setNums((n) => ({ ...n, [key]: e.target.value.replace(/[^\d]/g, "").slice(0, 10) }))} />
    </label>
  );

  return (
    <div className="max-w-[760px] mx-auto px-5 pt-24 pb-16 text-[#1F1F29]" data-testid={`free-tool-${tool}`}>
      <p className="text-[12px] font-bold tracking-widest uppercase text-[#7C3AED]">Free tool · no sign-up</p>
      <h1 className="mt-2 text-[30px] sm:text-[38px] font-bold tracking-[-0.02em] leading-tight">{t.h1}</h1>
      <p className="mt-3 text-[16px] text-[#5F6672] leading-relaxed">{t.intro}</p>

      <div className="mt-7 rounded-3xl border border-[#ECE9F3] bg-[#FBFAFE] p-5 sm:p-6">
        <form onSubmit={lookUp} className="flex gap-2">
          <input className={toolInput} placeholder="Instagram username, e.g. @ybex.in" value={username} onChange={(e) => setUsername(e.target.value)} aria-label="Instagram username" data-testid="tool-username" />
          <button type="submit" disabled={busy} className="h-12 shrink-0 px-5 rounded-xl bg-[#7C3AED] text-white font-semibold text-[15px] disabled:opacity-60" data-testid="tool-check">{busy ? "Checking…" : "Check"}</button>
        </form>
        {note ? <p className="mt-2 text-[13px] text-[#B45309]" data-testid="tool-note">{note}</p> : null}
        {who ? (
          <div className="mt-3 flex items-center gap-3">
            {who.photo ? <img src={who.photo} alt="" className="w-9 h-9 rounded-full object-cover" /> : null}
            <span className="text-[14px] font-semibold">@{who.username}{who.name ? <span className="font-normal text-[#5F6672]"> · {who.name}</span> : null}</span>
          </div>
        ) : null}
        <p className="mt-5 text-[13px] font-semibold text-[#8A8799]">Or enter the numbers (averages of the last 10–12 posts)</p>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field("followers", "Followers", "e.g. 20000")}
          {field("likes", "Average likes per post", "e.g. 600")}
          {field("comments", "Average comments per post", "e.g. 20")}
          {fake ? field("views", "Average Reel views (optional)", "e.g. 8000") : null}
        </div>

        {er != null ? (
          <div className="mt-6 rounded-2xl bg-white border border-[#ECE9F3] p-5" data-testid="tool-result">
            {fake && quality ? (
              <>
                <div className="flex items-end gap-3">
                  <span className="text-[44px] font-bold leading-none" data-testid="tool-score">{quality.score}</span>
                  <span className="pb-1 text-[14px] text-[#5F6672]">/ 100 estimated audience quality</span>
                </div>
                <p className={`mt-2 text-[16px] font-semibold ${tone(quality.score >= 75)}`}>{quality.label}</p>
                <ul className="mt-3 space-y-2">
                  {quality.signals.map((sg, i) => <li key={i} className={`text-[14px] leading-snug ${tone(sg.ok)}`}>{sg.ok ? "✓" : "!"} <span className="text-[#3F3D4A]">{sg.text}</span></li>)}
                </ul>
                <p className="mt-3 text-[12px] text-[#8A8799]">An estimate from public numbers, not an audit of every follower. Open a few posts and read the comments before you decide.</p>
              </>
            ) : (
              <>
                <div className="flex items-end gap-3">
                  <span className="text-[44px] font-bold leading-none" data-testid="tool-er">{er}%</span>
                  <span className="pb-1 text-[14px] text-[#5F6672]">engagement rate</span>
                </div>
                <p className="mt-2 text-[16px] font-semibold">{verdict} for a {bench.tier} account <span className="font-normal text-[#5F6672]">(usual: {bench.low}–{bench.high}%)</span></p>
                <p className="mt-2 text-[13px] text-[#5F6672]">({fmtNum(nums.likes || 0)} likes + {fmtNum(nums.comments || 0)} comments) ÷ {fmtNum(nums.followers)} followers × 100</p>
              </>
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-8 rounded-2xl bg-[#7C3AED] text-white p-5 sm:p-6">
        <p className="text-[18px] font-bold">Find creators with real audiences</p>
        <p className="mt-1 text-[14px] text-white/85">Every creator on Ybex shows numbers pulled from Instagram — compare reach and engagement, then hire directly. 0% fee.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/app" className="h-11 px-5 rounded-xl bg-white text-[#7C3AED] font-semibold text-[14px] inline-flex items-center" data-testid="tool-cta">Get Ybex free</Link>
          <Link to={other.path} className="h-11 px-5 rounded-xl border border-white/40 text-white font-semibold text-[14px] inline-flex items-center">Try the {other.h1.replace(/^Instagram\s+/, "")}</Link>
        </div>
      </div>

      <h2 className="mt-10 text-[22px] font-bold">Frequently asked questions</h2>
      <div className="mt-3 divide-y divide-[#ECE9F3] border-y border-[#ECE9F3]">
        {t.faqs.map((f) => (
          <details key={f.q} className="py-4 group">
            <summary className="cursor-pointer list-none font-semibold text-[15px] flex justify-between gap-3">{f.q}<span className="text-[#7C3AED] group-open:rotate-45 transition-transform">+</span></summary>
            <p className="mt-2 text-[14px] text-[#5F6672] leading-relaxed">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-[14px]"><Link to="/blog" className="text-[#7C3AED] font-semibold">Read more guides on the Ybex Journal →</Link></p>
    </div>
  );
}


// ═══ v534 (Ravi, 11 Dec — SEO): /influencers and /influencers/:slug — city / niche influencer lists ══════════════════
// Same text and numbers the server puts in the HTML for Google (src/lib/influencerPages.js + backend/blogSeo.ts).

const INF_BRIEF_URL = "/brand/campaigns/create";
const INF_FIRST_CARDS = 12; // the rest behind "Show more" (Google gets all of them in the server HTML)
const infFont = { fontFamily: "'DM Sans', system-ui, sans-serif" };

function InfBriefButton({ className = "", children = "Post a brief — free", testId = "inf-post-brief" }) {
  return (
    <Link to={INF_BRIEF_URL} data-testid={testId}
      className={`inline-flex items-center justify-center gap-2 h-12 px-6 rounded-2xl bg-[#7C3AED] text-white text-[15px] font-bold shadow-[0_10px_24px_rgba(124,58,237,0.28)] active:scale-[0.98] transition ${className}`}>
      {children} <ArrowRight size={17} strokeWidth={2.5} />
    </Link>
  );
}

function InfStat({ icon: Icon, value, label }) {
  return (
    <div className="flex-1 min-w-0 rounded-2xl bg-white border border-[#ECE9F3] px-3.5 py-3">
      <div className="flex items-center gap-1.5 text-[#7C3AED]"><Icon size={15} strokeWidth={2.4} /><span className="text-[20px] font-bold text-[#1F1F29] leading-none">{value}</span></div>
      <div className="mt-1 text-[12px] text-[#6B6880] leading-tight">{label}</div>
    </div>
  );
}

function InfAvatar({ c }) {
  const [bad, setBad] = useState(false);
  const initials = c.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  if (c.photo && !bad) return <img src={c.photo} alt={c.name} loading="lazy" onError={() => setBad(true)} className="w-12 h-12 rounded-full object-cover bg-[#F1EBFE] shrink-0" />;
  return <div className="w-12 h-12 rounded-full bg-[#F1EBFE] text-[#7C3AED] font-bold flex items-center justify-center shrink-0" aria-hidden="true">{initials}</div>;
}

function InfCreatorCard({ c, showCity }) {
  const cell = "min-w-0 px-1";
  return (
    <Link to={`/creator/${encodeURIComponent(c.id)}`} data-testid="inf-card"
      className="group rounded-2xl bg-white border border-[#ECE9F3] p-3.5 flex flex-col hover:border-[#C9B5FA] hover:shadow-[0_10px_26px_rgba(31,31,41,0.07)] transition">
      <div className="flex items-center gap-3 min-w-0">
        <InfAvatar c={c} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-[15px] font-bold text-[#1F1F29] truncate">{c.name}</span>
            <BadgeCheck size={15} className="text-[#7C3AED] shrink-0" aria-label="Verified by Ybex" />
          </div>
          <div className="text-[12.5px] text-[#6B6880] truncate">
            {c.handle ? `@${c.handle}` : c.tier}
            {c.niche ? <span> · {c.niche}</span> : null}
            {showCity && c.city ? <span className="inline-flex items-center gap-0.5"> · <MapPin size={11} className="inline" />{c.city}</span> : null}
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 divide-x divide-[#F0EEF5] rounded-xl bg-[#FAF9FD] py-2 text-center">
        <div className={cell}><div className="text-[14.5px] font-bold text-[#1F1F29]">{fmtFollowers(c.followers)}</div><div className="text-[11px] text-[#6B6880]">Followers</div></div>
        <div className={cell}><div className="text-[14.5px] font-bold text-[#1F1F29]">{c.er != null ? `${c.er}%` : "—"}</div><div className="text-[11px] text-[#6B6880]">Engagement</div></div>
        <div className={cell}><div className="text-[14.5px] font-bold text-[#1F1F29] truncate">{c.rate ? inr(c.rate) : c.tier}</div><div className="text-[11px] text-[#6B6880]">{c.rate ? "Reel from" : "Size"}</div></div>
      </div>
    </Link>
  );
}

function InfFaq({ faqs }) {
  return (
    <div className="divide-y divide-[#ECE9F3] rounded-2xl border border-[#ECE9F3] bg-white" data-testid="inf-faq">
      {faqs.map((f, i) => (
        <details key={i} className="group px-4 sm:px-5" open={i === 0}>
          <summary className="list-none cursor-pointer py-4 flex items-start justify-between gap-3 text-[15px] font-semibold text-[#1F1F29]">
            <h3 className="text-[15px] font-semibold">{f.q}</h3>
            <ChevronDown size={18} className="mt-0.5 shrink-0 text-[#8A8799] transition group-open:rotate-180" />
          </summary>
          <p className="pb-4 -mt-1 text-[14.5px] text-[#4A4858] leading-relaxed">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

const infLinkLabel = (l) => (l.kind === "city" ? `Influencers in ${l.name}` : `${l.name} influencers`);

export function InfluencerListPage() {
  const { slug = "" } = useParams();
  const [page, setPage] = useState(null);
  const [state, setState] = useState("loading");
  const [others, setOthers] = useState([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    setState("loading"); setPage(null); setShowAll(false);
    api.get(`public/influencers/${encodeURIComponent(slug.toLowerCase())}`)
      .then(({ data }) => { if (alive) { setPage(data); setState("ok"); } })
      .catch((e) => { if (alive) { setOthers(e?.response?.data?.pages || []); setState(e?.response?.status === 404 ? "none" : "error"); } });
    return () => { alive = false; };
  }, [slug]);

  useEffect(() => {
    if (!page) return undefined;
    const url = `${window.location.origin}/influencers/${page.slug}`;
    return applyPageMeta({ title: page.title, description: page.description, canonical: url, jsonLd: [faqPageLd(page.faqs)] });
  }, [page]);

  if (state === "loading") {
    return (
      <div className="max-w-[1040px] mx-auto px-5 pt-24 pb-16" style={infFont} data-testid="inf-loading">
        <div className="h-4 w-40 rounded bg-[#EEEAF6] animate-pulse" />
        <div className="mt-4 h-10 w-3/4 rounded-xl bg-[#EEEAF6] animate-pulse" />
        <div className="mt-4 h-24 rounded-2xl bg-[#F4F1FB] animate-pulse" />
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-44 rounded-2xl bg-[#F4F1FB] animate-pulse" />)}</div>
      </div>
    );
  }
  if (state !== "ok") {
    return (
      <div className="max-w-[640px] mx-auto px-5 pt-28 pb-16 text-center" style={infFont} data-testid="inf-none">
        <h1 className="text-[26px] font-bold text-[#1F1F29]">{state === "none" ? "No list here yet" : "Couldn't load this page"}</h1>
        <p className="mt-2 text-[15px] text-[#5F6672]">{state === "none" ? "We show a city or niche once 10 or more verified creators are on Ybex." : "Please check your connection and try again."}</p>
        {others.length ? <div className="mt-6 flex flex-wrap justify-center gap-2">{others.slice(0, 10).map((l) => <Link key={l.slug} to={`/influencers/${l.slug}`} className="px-3 py-1.5 rounded-full bg-[#F4F1FB] text-[#5B4A8B] text-[13.5px] font-semibold">{infLinkLabel(l)}</Link>)}</div> : null}
        <div className="mt-7 flex justify-center gap-3"><Link to="/creators" className="h-12 px-5 rounded-2xl border border-[#E5E2EE] text-[15px] font-semibold inline-flex items-center">Explore creators</Link><InfBriefButton /></div>
      </div>
    );
  }

  const p = page;
  const isCity = p.kind === "city";
  const [lead, data, how] = p.intro;
  return (
    <div className="bg-[#FBFAFE] min-h-screen" style={infFont} data-testid={`inf-page-${p.slug}`}>
      <div className="max-w-[1040px] mx-auto px-5 pt-24 pb-28 sm:pb-16 text-[#1F1F29]">
        <nav className="text-[12.5px] text-[#8A8799]" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-[#7C3AED]">Ybex</Link> <span className="mx-1">›</span>
          <Link to="/influencers" className="hover:text-[#7C3AED]">Influencers</Link> <span className="mx-1">›</span>
          <span className="text-[#4A4858]">{p.name}</span>
        </nav>

        <header className="mt-3 grid lg:grid-cols-[1fr_280px] gap-5 lg:gap-8 items-start">
          <div>
            <p className="text-[12px] font-bold tracking-widest uppercase text-[#7C3AED]">{p.count} verified creators</p>
            <h1 className="mt-2 text-[32px] sm:text-[42px] font-bold tracking-[-0.025em] leading-[1.08]">{p.h1}</h1>
            <p className="mt-4 text-[15.5px] sm:text-[16.5px] text-[#4A4858] leading-relaxed">{lead}</p>
            <div className="mt-5 hidden sm:flex flex-wrap gap-3">
              <InfBriefButton />
              <Link to="/creators" className="h-12 px-5 rounded-2xl border border-[#E5E2EE] bg-white text-[15px] font-semibold inline-flex items-center">Explore all creators</Link>
            </div>
          </div>
          <div className="flex lg:flex-col gap-2.5">
            <InfStat icon={Users} value={p.count} label={isCity ? `creators in ${p.name}` : "verified creators"} />
            <InfStat icon={Sparkles} value={fmtFollowers(p.reach)} label="combined followers" />
            {p.medianEr != null ? <InfStat icon={TrendingUp} value={`${p.medianEr}%`} label="typical engagement" /> : null}
          </div>
        </header>

        <section className="mt-10" aria-labelledby="inf-creators">
          <div className="flex items-end justify-between gap-3">
            <h2 id="inf-creators" className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em]">{isCity ? `Top creators in ${p.name}` : `Top ${p.name.toLowerCase()} creators`}</h2>
            <Link to="/creators" className="text-[14px] font-semibold text-[#7C3AED] shrink-0">Explore all</Link>
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {p.cards.slice(0, showAll ? p.cards.length : INF_FIRST_CARDS).map((c) => <InfCreatorCard key={c.id || c.name} c={c} showCity={!isCity} />)}
          </div>
          {!showAll && p.cards.length > INF_FIRST_CARDS ? (
            <button type="button" onClick={() => setShowAll(true)} data-testid="inf-show-more"
              className="mt-4 w-full sm:w-auto sm:px-8 h-11 rounded-2xl border border-[#E5E2EE] bg-white text-[14.5px] font-semibold text-[#3F3D4A]">Show {p.cards.length - INF_FIRST_CARDS} more creators</button>
          ) : null}
          <div className="mt-8 rounded-2xl bg-white border border-[#ECE9F3] p-5">
            <h3 className="text-[16px] font-bold">{isCity ? `About ${p.name} creators on Ybex` : `About these ${p.name.toLowerCase()} creators`}</h3>
            <p className="mt-2 text-[14.5px] text-[#4A4858] leading-relaxed">{data}</p>
          </div>
        </section>

        <section className="mt-12" aria-labelledby="inf-price" data-testid="inf-price">
          <h2 id="inf-price" className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em]">Price range</h2>
          <p className="mt-1.5 text-[14.5px] text-[#5F6672]">What an Instagram Reel usually costs, by creator size. Followers set the band; views, engagement and usage rights decide where a price lands.</p>
          {p.price.real ? (
            <div className="mt-4 rounded-2xl bg-[#7C3AED] text-white p-5">
              <div className="text-[13px] text-white/80">On Ybex rate cards ({p.price.real.count} creators here)</div>
              <div className="mt-1 text-[26px] font-bold">{inr(p.price.real.low)} – {inr(p.price.real.high)}</div>
              <div className="text-[13.5px] text-white/85">per Reel · typical {inr(p.price.real.median)}</div>
            </div>
          ) : null}
          <div className={`mt-3 grid grid-cols-2 gap-2.5 ${p.price.tiers.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {p.price.tiers.map((t) => (
              <div key={t.key} className="rounded-2xl bg-white border border-[#ECE9F3] p-4">
                <div className="flex items-center justify-between"><span className="text-[15px] font-bold">{t.label}</span>{t.count ? <span className="text-[12px] font-semibold text-[#5B4A8B] bg-[#F4F1FB] rounded-full px-2 py-0.5">{t.count} here</span> : null}</div>
                <div className="text-[12.5px] text-[#8A8799]">{t.range}</div>
                <div className="mt-2 text-[18px] font-bold text-[#1F1F29]">{inr(t.low)}{t.high ? ` – ${inr(t.high)}` : "+"}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 rounded-3xl bg-white border border-[#ECE9F3] p-5 sm:p-7 grid md:grid-cols-[1fr_auto] gap-5 items-center">
          <div>
            <h2 className="text-[20px] font-bold">How hiring works on Ybex</h2>
            <p className="mt-2 text-[14.5px] text-[#4A4858] leading-relaxed">{how}</p>
          </div>
          <InfBriefButton testId="inf-post-brief-2" />
        </section>

        <section className="mt-12" aria-labelledby="inf-faq-h">
          <h2 id="inf-faq-h" className="text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] mb-4">Frequently asked questions</h2>
          <InfFaq faqs={p.faqs} />
        </section>

        {p.related?.length ? (
          <section className="mt-12">
            <h2 className="text-[18px] font-bold">More influencer lists</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {p.related.map((l) => <Link key={l.slug} to={`/influencers/${l.slug}`} className="px-3.5 py-2 rounded-full bg-white border border-[#ECE9F3] text-[13.5px] font-semibold text-[#3F3D4A] hover:border-[#C9B5FA]">{infLinkLabel(l)} <span className="text-[#8A8799] font-normal">· {l.count}</span></Link>)}
            </div>
          </section>
        ) : null}
      </div>

      {/* phone: the brief button stays in reach */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur border-t border-[#ECE9F3]">
        <InfBriefButton className="w-full" testId="inf-post-brief-sticky" />
      </div>
    </div>
  );
}

export function InfluencersIndexPage() {
  const [pages, setPages] = useState(null);
  useEffect(() => {
    let alive = true;
    api.get("public/influencers").then(({ data }) => alive && setPages(data?.pages || [])).catch(() => alive && setPages([]));
    return () => { alive = false; };
  }, []);
  useEffect(() => applyPageMeta({ title: "Find Influencers in India by City & Niche | Ybex", description: "Find verified Instagram influencers in India by city and niche — real followers, engagement and rates on Ybex.", canonical: `${window.location.origin}/influencers` }), []);
  const cities = (pages || []).filter((x) => x.kind === "city"), cats = (pages || []).filter((x) => x.kind === "category");
  const group = (title, list) => list.length ? (
    <section className="mt-8">
      <h2 className="text-[20px] font-bold">{title}</h2>
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {list.map((l) => (
          <Link key={l.slug} to={`/influencers/${l.slug}`} data-testid="inf-index-link" className="rounded-2xl bg-white border border-[#ECE9F3] px-4 py-3.5 flex items-center justify-between hover:border-[#C9B5FA]">
            <span className="text-[15px] font-semibold text-[#1F1F29]">{infLinkLabel(l)}</span>
            <span className="text-[13px] text-[#6B6880]">{l.count} creators</span>
          </Link>
        ))}
      </div>
    </section>
  ) : null;
  return (
    <div className="bg-[#FBFAFE] min-h-screen" style={infFont}>
      <div className="max-w-[1040px] mx-auto px-5 pt-24 pb-16 text-[#1F1F29]">
        <p className="text-[12px] font-bold tracking-widest uppercase text-[#7C3AED]">Verified creators on Ybex</p>
        <h1 className="mt-2 text-[32px] sm:text-[42px] font-bold tracking-[-0.025em] leading-[1.08]">Find influencers in India by city and niche</h1>
        <p className="mt-3 text-[16px] text-[#4A4858] max-w-[680px]">Real followers, engagement and rates for every creator. Pick a city or niche, compare creators, then post a free brief.</p>
        <div className="mt-5"><InfBriefButton /></div>
        {pages == null ? <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 rounded-2xl bg-[#F4F1FB] animate-pulse" />)}</div> : null}
        {group("By city", cities)}
        {group("By niche", cats)}
      </div>
    </div>
  );
}

