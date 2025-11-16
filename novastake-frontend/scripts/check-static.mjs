import * as fs from "fs";
import * as path from "path";

const errors = [];

// Check for SSR/ISR/Edge violations
function checkForSSRViolations(dir) {
  const files = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const file of files) {
    const fullPath = path.join(dir, file.name);
    
    if (file.isDirectory()) {
      // Skip node_modules and .next
      if (file.name === "node_modules" || file.name === ".next" || file.name === "out") {
        continue;
      }
      checkForSSRViolations(fullPath);
    } else if (file.name.endsWith(".tsx") || file.name.endsWith(".ts")) {
      const content = fs.readFileSync(fullPath, "utf-8");
      
      // Check for server-only imports
      if (content.includes("server-only")) {
        errors.push(`❌ ${fullPath}: Contains 'server-only' import`);
      }
      
      // Check for getServerSideProps
      if (content.includes("getServerSideProps")) {
        errors.push(`❌ ${fullPath}: Uses getServerSideProps`);
      }
      
      // Check for API routes
      if (fullPath.includes("/api/")) {
        errors.push(`❌ ${fullPath}: API route detected`);
      }
      
      // Check for next/headers
      if (content.includes("next/headers")) {
        errors.push(`❌ ${fullPath}: Uses next/headers`);
      }
      
      // Check for cookies()
      if (content.includes("cookies()")) {
        errors.push(`❌ ${fullPath}: Uses cookies()`);
      }
      
      // Check for dynamic routes without generateStaticParams
      if (file.name.includes("[") && file.name.includes("]")) {
        const dirPath = path.dirname(fullPath);
        const hasGenerateStaticParams = fs.readdirSync(dirPath).some(
          (f) => f.includes("generateStaticParams") || content.includes("generateStaticParams")
        );
        if (!hasGenerateStaticParams && !content.includes("generateStaticParams")) {
          errors.push(`❌ ${fullPath}: Dynamic route without generateStaticParams`);
        }
      }
    }
  }
}

// Check next.config.ts
const configPath = path.resolve("./next.config.ts");
if (fs.existsSync(configPath)) {
  const config = fs.readFileSync(configPath, "utf-8");
  if (!config.includes("output: 'export'") && !config.includes('output: "export"')) {
    errors.push(`❌ next.config.ts: Missing output: 'export'`);
  }
  if (!config.includes("images") || !config.includes("unoptimized")) {
    errors.push(`❌ next.config.ts: Missing images.unoptimized: true`);
  }
  if (!config.includes("trailingSlash")) {
    errors.push(`❌ next.config.ts: Missing trailingSlash: true`);
  }
}

// Run checks
console.log("Checking for static export violations...\n");
checkForSSRViolations(path.resolve("./app"));
if (fs.existsSync(path.resolve("./pages"))) {
  checkForSSRViolations(path.resolve("./pages"));
}

if (errors.length > 0) {
  console.error("\n❌ Static export check failed:\n");
  errors.forEach((err) => console.error(err));
  process.exit(1);
} else {
  console.log("✅ Static export check passed!");
}
