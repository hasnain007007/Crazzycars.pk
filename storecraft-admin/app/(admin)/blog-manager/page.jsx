import BlogPostsTable from "@/components/blog/BlogPostsTable";
import InsightsPageCard from "@/components/blog/InsightsPageCard";

export const metadata = {
  title: "Blog",
};

export default function Page() {
  return (
    <div style={{ padding: 24 }}>
      <InsightsPageCard />
      <BlogPostsTable />
    </div>
  );
}

