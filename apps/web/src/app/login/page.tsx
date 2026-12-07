import { AlbumHeader, HeirloomStory, TAGLINE } from "../album-header";
import { HeirloomRow } from "../heirlooms";

import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex flex-col items-center gap-8 px-6 py-10">
      <AlbumHeader subtitle={TAGLINE} />
      <HeirloomStory />
      <div className="print w-full max-w-md">
        <LoginForm />
      </div>
      <HeirloomRow />
    </main>
  );
}
