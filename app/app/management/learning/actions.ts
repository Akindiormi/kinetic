"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserRoles, hasAnyRole } from "@/lib/auth/roles";

const providers = ["youtube", "vimeo", "mux", "cloudflare_stream"] as const;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validVideoId(provider: string, id: string) {
  if (provider === "youtube") return /^[A-Za-z0-9_-]{11}$/.test(id);
  if (provider === "vimeo") return /^\d{6,12}$/.test(id);
  if (provider === "mux") return /^[A-Za-z0-9_-]{10,80}$/.test(id);
  if (provider === "cloudflare_stream") return /^[a-f0-9]{32}$/i.test(id);
  return false;
}

export async function createFitnessTutorialAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "general");
  const description = String(formData.get("description") ?? "").trim();
  const difficulty = String(formData.get("difficulty") ?? "beginner");
  const provider = String(formData.get("video_provider") ?? "youtube");
  const videoId = String(formData.get("provider_video_id") ?? "").trim();
  const duration = Number(formData.get("duration_seconds") ?? 60);
  const instructions = String(formData.get("instructions") ?? "").trim();
  const mistakes = String(formData.get("common_mistakes") ?? "").trim();
  const safety = String(formData.get("safety_notes") ?? "").trim();
  const equipment = String(formData.get("equipment_needed") ?? "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
  const muscles = String(formData.get("target_muscles") ?? "").split(",").map(x => x.trim()).filter(Boolean).slice(0, 20);
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const rightsConfirmed = formData.get("rights_confirmed") === "on";
  const aiGenerated = formData.get("is_ai_generated") === "on";

  if (!uuidPattern.test(locationId) || title.length < 3 || title.length > 140 ||
    !["beginner","strength","muscle_building","weight_loss","cardio","mobility","flexibility","nutrition","general"].includes(category) ||
    description.length < 10 || description.length > 2000 ||
    !["beginner","intermediate","advanced","all_levels"].includes(difficulty) ||
    !providers.includes(provider as typeof providers[number]) || !validVideoId(provider, videoId) ||
    !Number.isInteger(duration) || duration < 15 || duration > 7200 ||
    instructions.length < 10 || instructions.length > 5000 || safety.length < 5 || safety.length > 2000 ||
    (sourceUrl && (!sourceUrl.startsWith("https://") || sourceUrl.length > 1000))) {
    redirect("/app/management/learning?result=invalid");
  }

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management","trainer"])) redirect("/app/staff");

  const supabase = await createClient();
  const { error } = await supabase.from("fitness_tutorials").insert({
    location_id: locationId, title, category, description, difficulty,
    duration_seconds: duration, video_provider: provider, provider_video_id: videoId,
    instructions, common_mistakes: mistakes || null, safety_notes: safety,
    equipment_needed: equipment, target_muscles: muscles, source_url: sourceUrl || null,
    rights_confirmed: rightsConfirmed, is_ai_generated: aiGenerated,
    status: "draft", created_by: user.id,
  });
  if (error) redirect("/app/management/learning?result=save-error");
  revalidatePath("/app/management/learning");
  revalidatePath("/app/learn");
  redirect("/app/management/learning?result=draft-created");
}

export async function publishFitnessTutorialAction(formData: FormData) {
  const tutorialId = String(formData.get("tutorial_id") ?? "");
  if (!uuidPattern.test(tutorialId)) redirect("/app/management/learning?result=invalid");
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management"])) redirect("/app/staff");
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_tutorials").update({
    status: "published", reviewed_by: user.id, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq("id", tutorialId).eq("status", "draft").eq("rights_confirmed", true);
  if (error) redirect("/app/management/learning?result=publish-error");
  revalidatePath("/app/management/learning");
  revalidatePath("/app/learn");
  redirect("/app/management/learning?result=published");
}

export async function requestAiFitnessVideoAction(formData: FormData) {
  const locationId = String(formData.get("location_id") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const topic = String(formData.get("exercise_or_topic") ?? "").trim();
  const style = String(formData.get("visual_style") ?? "realistic_coach");
  const duration = Number(formData.get("target_duration_seconds") ?? 60);
  const brief = String(formData.get("creative_brief") ?? "").trim();
  if (!uuidPattern.test(locationId) || title.length < 3 || title.length > 140 ||
    topic.length < 3 || topic.length > 160 ||
    !["realistic_coach","anatomy_explainer","motion_graphics"].includes(style) ||
    !Number.isInteger(duration) || duration < 15 || duration > 30 ||
    brief.length < 20 || brief.length > 4000) redirect("/app/management/learning?result=request-invalid");

  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management","trainer"])) redirect("/app/staff");
  const supabase = await createClient();
  const { error } = await supabase.from("fitness_video_generation_requests").insert({
    location_id: locationId, title, exercise_or_topic: topic, visual_style: style,
    target_duration_seconds: duration, creative_brief: brief, requested_by: user.id, status: "queued",
  });
  if (error) redirect("/app/management/learning?result=request-error");
  revalidatePath("/app/management/learning");
  redirect("/app/management/learning?result=requested");
}


export async function startKlingVideoGenerationAction(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "");
  if (!uuidPattern.test(requestId)) redirect("/app/management/learning?result=invalid");
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management"])) redirect("/app/staff");
  const apiKey = process.env.KLING_API_KEY;
  if (!apiKey) redirect("/app/management/learning?result=provider-not-configured");

  const supabase = await createClient();
  const { data: request, error: readError } = await supabase.from("fitness_video_generation_requests")
    .select("id,title,exercise_or_topic,visual_style,target_duration_seconds,creative_brief,status,provider_job_id")
    .eq("id", requestId).maybeSingle();
  if (readError || !request) redirect("/app/management/learning?result=request-not-found");
  if (request.status !== "queued" || request.provider_job_id) redirect("/app/management/learning?result=already-submitted");
  if (request.target_duration_seconds < 3 || request.target_duration_seconds > 30) {
    redirect("/app/management/learning?result=duration-unsupported");
  }

  // Recover by our stable external ID before creating a billable task. This prevents duplicate
  // charges if Kling accepted a request but saving its task ID to Supabase previously failed.
  let recoveryResponse: Response;
  try {
    recoveryResponse = await fetch(`https://api-singapore.klingai.com/tasks?external_task_ids=${encodeURIComponent(request.id)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      cache: "no-store",
    });
  } catch {
    redirect("/app/management/learning?result=provider-network-error");
  }
  const recoveryPayload = await recoveryResponse.json().catch(() => null) as {
    code?:number; data?:Array<{id?:string;status?:string}>
  } | null;
  if (!recoveryResponse.ok || recoveryPayload?.code !== 0) redirect("/app/management/learning?result=provider-poll-error");
  const recoveredTask = recoveryPayload.data?.find(item => typeof item.id === "string");
  if (recoveredTask?.id) {
    const { error } = await supabase.from("fitness_video_generation_requests").update({
      provider: "kling", provider_job_id: recoveredTask.id,
      status: recoveredTask.status === "failed" ? "failed" : "processing",
      updated_at: new Date().toISOString(),
    }).eq("id", requestId).eq("status", "queued");
    if (error) redirect("/app/management/learning?result=provider-save-error");
    revalidatePath("/app/management/learning");
    redirect("/app/management/learning?result=generation-started");
  }

  const styleGuide = request.visual_style === "realistic_coach"
    ? "Photorealistic professional fitness coach in a clean, well-equipped modern gym."
    : request.visual_style === "anatomy_explainer"
      ? "High-quality educational 3D anatomy visualization with accurate human musculature."
      : "Clean premium motion graphics for a professional fitness education brand.";
  const prompt = [
    "Create a short, clear, educational fitness instruction video for the KINETIC gym learning platform.",
    styleGuide,
    `Lesson title: ${request.title}. Exercise or topic: ${request.exercise_or_topic}.`,
    request.creative_brief,
    "Show controlled, anatomically plausible movement. Keep the camera framing clear enough to see the full exercise technique. Avoid impossible joint positions, extra limbs, distorted equipment, unsafe loading, fast cuts, logos, watermarks, or unreadable on-screen text.",
    "This is an educational visual draft and must be reviewed by a qualified trainer before publication."
  ].join("\n");

  let response: Response;
  try {
    response = await fetch("https://api-singapore.klingai.com/text-to-video/kling-4.0", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        settings: { duration: request.target_duration_seconds, resolution: "720p", aspect_ratio: "16:9" },
        options: { external_task_id: request.id, watermark_info: { enabled: false } }
      }),
      cache: "no-store",
    });
  } catch {
    redirect("/app/management/learning?result=provider-network-error");
  }
  const payload = await response.json().catch(() => null) as {code?:number;message?:string;data?:{id?:string;status?:string}} | null;
  const taskId = payload?.data?.id;
  if (!response.ok || payload?.code !== 0 || !taskId) {
    redirect("/app/management/learning?result=provider-submit-error");
  }
  const { error } = await supabase.from("fitness_video_generation_requests").update({
    provider: "kling", provider_job_id: taskId, status: "processing", error_message: null, updated_at: new Date().toISOString(),
  }).eq("id", requestId).eq("status", "queued");
  if (error) redirect("/app/management/learning?result=provider-save-error");
  revalidatePath("/app/management/learning");
  redirect("/app/management/learning?result=generation-started");
}

export async function refreshKlingVideoGenerationAction(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "");
  if (!uuidPattern.test(requestId)) redirect("/app/management/learning?result=invalid");
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management"])) redirect("/app/staff");
  const apiKey = process.env.KLING_API_KEY;
  if (!apiKey) redirect("/app/management/learning?result=provider-not-configured");
  const supabase = await createClient();
  const { data: request, error: readError } = await supabase.from("fitness_video_generation_requests")
    .select("id,provider,provider_job_id,status").eq("id", requestId).maybeSingle();
  if (readError || !request || request.provider !== "kling" || !request.provider_job_id) {
    redirect("/app/management/learning?result=request-not-found");
  }
  let response: Response;
  try {
    response = await fetch(`https://api-singapore.klingai.com/tasks?task_ids=${encodeURIComponent(request.provider_job_id)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      cache: "no-store",
    });
  } catch {
    redirect("/app/management/learning?result=provider-network-error");
  }
  const payload = await response.json().catch(() => null) as {
    code?:number; data?:Array<{id?:string;status?:string;message?:string;outputs?:Array<{type?:string;id?:string;url?:string}>}>
  } | null;
  const task = payload?.data?.find(item => item.id === request.provider_job_id);
  if (!response.ok || payload?.code !== 0 || !task) redirect("/app/management/learning?result=provider-poll-error");

  const now = new Date().toISOString();
  if (task.status === "succeeded") {
    const output = task.outputs?.find(item => item.type === "video" && typeof item.url === "string" && item.url.startsWith("https://"));
    if (!output?.url) redirect("/app/management/learning?result=provider-output-missing");
    const { error } = await supabase.from("fitness_video_generation_requests").update({
      status: "review_required", generated_video_url: output.url, generated_video_id: output.id ?? null,
      generated_at: now, updated_at: now, error_message: null,
    }).eq("id", requestId);
    if (error) redirect("/app/management/learning?result=provider-save-error");
  } else if (task.status === "failed") {
    await supabase.from("fitness_video_generation_requests").update({
      status: "failed", error_message: (task.message ?? "The video provider reported a generation failure.").slice(0, 1000), updated_at: now,
    }).eq("id", requestId);
  } else {
    await supabase.from("fitness_video_generation_requests").update({ status: "processing", updated_at: now }).eq("id", requestId);
  }
  revalidatePath("/app/management/learning");
  redirect("/app/management/learning?result=status-refreshed");
}


export async function archiveKlingVideoToLibraryAction(formData: FormData) {
  const requestId = String(formData.get("request_id") ?? "");
  if (!uuidPattern.test(requestId)) redirect("/app/management/learning?result=invalid");
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management"])) redirect("/app/staff");

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) redirect("/app/management/learning?result=cloudflare-not-configured");

  const supabase = await createClient();
  const { data: request, error: readError } = await supabase.from("fitness_video_generation_requests")
    .select("id,location_id,title,exercise_or_topic,target_duration_seconds,creative_brief,status,generated_video_url,output_video_id,output_video_provider,tutorial_id,archive_started_at")
    .eq("id", requestId).maybeSingle();
  if (readError || !request) redirect("/app/management/learning?result=request-not-found");
  if (request.tutorial_id) redirect("/app/management/learning?result=already-archived");
  if (!request.generated_video_url && !(request.output_video_provider === "cloudflare_stream" && request.output_video_id)) {
    redirect("/app/management/learning?result=archive-not-ready");
  }
  if (request.status !== "review_required" && request.status !== "archiving") {
    redirect("/app/management/learning?result=archive-not-ready");
  }
  if (request.status === "archiving" && request.archive_started_at &&
      Date.now() - new Date(request.archive_started_at).getTime() < 10 * 60 * 1000) {
    redirect("/app/management/learning?result=archive-in-progress");
  }

  const now = new Date().toISOString();
  let claimQuery = supabase.from("fitness_video_generation_requests")
    .update({ status: "archiving", archive_started_at: now, updated_at: now })
    .eq("id", requestId).eq("status", request.status);
  if (request.status === "archiving" && request.archive_started_at) {
    claimQuery = claimQuery.eq("archive_started_at", request.archive_started_at);
  }
  const { data: claimed, error: claimError } = await claimQuery.select("id").maybeSingle();
  if (claimError || !claimed) redirect("/app/management/learning?result=archive-in-progress");

  let streamId = request.output_video_provider === "cloudflare_stream" ? request.output_video_id : null;
  if (!streamId) {
    let response: Response;
    try {
      response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/copy`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          url: request.generated_video_url,
          meta: { name: request.title, source: "kling-ai", kinetic_request_id: request.id },
        }),
        cache: "no-store",
      });
    } catch {
      await supabase.from("fitness_video_generation_requests").update({
        status: "review_required", archive_started_at: null, updated_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "archiving");
      redirect("/app/management/learning?result=archive-network-error");
    }
    const payload = await response.json().catch(() => null) as {
      success?: boolean; errors?: Array<{message?:string}>; result?: {uid?:string}
    } | null;
    streamId = payload?.result?.uid ?? null;
    if (!response.ok || !payload?.success || !streamId) {
      await supabase.from("fitness_video_generation_requests").update({
        status: "review_required", archive_started_at: null,
        error_message: (payload?.errors?.[0]?.message ?? "Cloudflare Stream rejected the archival request.").slice(0,1000),
        updated_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "archiving");
      redirect("/app/management/learning?result=archive-provider-error");
    }
    const { error: uidSaveError } = await supabase.from("fitness_video_generation_requests").update({
      output_video_provider: "cloudflare_stream", output_video_id: streamId, updated_at: new Date().toISOString(),
    }).eq("id", requestId).eq("status", "archiving");
    if (uidSaveError) redirect("/app/management/learning?result=archive-save-error");
  }

  // Do not let a manager publish a video before Cloudflare has finished encoding it.
  let streamStatusResponse: Response;
  try {
    streamStatusResponse = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/${encodeURIComponent(streamId)}`, {
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      cache: "no-store",
    });
  } catch {
    await supabase.from("fitness_video_generation_requests").update({
      status: "review_required", archive_started_at: null, updated_at: new Date().toISOString(),
    }).eq("id", requestId).eq("status", "archiving");
    redirect("/app/management/learning?result=archive-status-error");
  }
  const streamStatus = await streamStatusResponse.json().catch(() => null) as {
    success?: boolean; result?: { readyToStream?: boolean; status?: {state?:string} }
  } | null;
  if (!streamStatusResponse.ok || !streamStatus?.success) {
    await supabase.from("fitness_video_generation_requests").update({
      status: "review_required", archive_started_at: null, updated_at: new Date().toISOString(),
    }).eq("id", requestId).eq("status", "archiving");
    redirect("/app/management/learning?result=archive-status-error");
  }
  if (streamStatus.result?.readyToStream !== true) {
    await supabase.from("fitness_video_generation_requests").update({
      status: "review_required", archive_started_at: null, updated_at: new Date().toISOString(),
    }).eq("id", requestId).eq("status", "archiving");
    redirect("/app/management/learning?result=archive-processing");
  }

  const { data: existingTutorial } = await supabase.from("fitness_tutorials")
    .select("id").eq("generation_request_id", requestId).maybeSingle();
  let tutorialId = existingTutorial?.id;
  if (!tutorialId) {
    const { data: tutorial, error: tutorialError } = await supabase.from("fitness_tutorials").insert({
      location_id: request.location_id,
      generation_request_id: request.id,
      title: request.title,
      category: "general",
      description: `AI-generated video lesson about ${request.exercise_or_topic}. This draft must be completed and reviewed by a qualified trainer before it is published to members.`,
      difficulty: "beginner",
      duration_seconds: request.target_duration_seconds,
      video_provider: "cloudflare_stream",
      provider_video_id: streamId,
      instructions: "Trainer review required: add clear, accurate setup instructions, movement phases, breathing guidance and appropriate regressions before publication.",
      safety_notes: "This AI-generated video is not yet approved as exercise guidance. A qualified trainer must verify biomechanics, equipment setup, safety cues and suitable regressions before members can view it.",
      rights_confirmed: false,
      is_ai_generated: true,
      ai_prompt: request.creative_brief,
      source_url: request.generated_video_url,
      status: "draft",
      created_by: user.id,
    }).select("id").single();
    if (tutorialError || !tutorial) {
      await supabase.from("fitness_video_generation_requests").update({
        status: "review_required", archive_started_at: null,
        error_message: "Video is safely archived, but the tutorial draft could not be created. Retry the archive action; it will reuse the saved Cloudflare video ID.",
        updated_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "archiving");
      redirect("/app/management/learning?result=archive-draft-error");
    }
    tutorialId = tutorial.id;
  }

  const { error: saveError } = await supabase.from("fitness_video_generation_requests").update({
    status: "review_required", output_video_provider: "cloudflare_stream", output_video_id: streamId,
    tutorial_id: tutorialId, archive_started_at: null, error_message: null, updated_at: new Date().toISOString(),
  }).eq("id", requestId).eq("status", "archiving");
  if (saveError) redirect("/app/management/learning?result=archive-save-error");

  revalidatePath("/app/management/learning");
  revalidatePath("/app/learn");
  redirect("/app/management/learning?result=archived-to-library");
}


export async function reviewAndPublishFitnessTutorialAction(formData: FormData) {
  const tutorialId = String(formData.get("tutorial_id") ?? "");
  const instructions = String(formData.get("instructions") ?? "").trim();
  const mistakes = String(formData.get("common_mistakes") ?? "").trim();
  const safety = String(formData.get("safety_notes") ?? "").trim();
  const rightsConfirmed = formData.get("rights_confirmed") === "on";
  if (!uuidPattern.test(tutorialId) || instructions.length < 10 || instructions.length > 5000 ||
      mistakes.length > 2000 || safety.length < 5 || safety.length > 2000 || !rightsConfirmed) {
    redirect("/app/management/learning?result=review-invalid");
  }
  const { user, roles } = await getCurrentUserRoles();
  if (!user) redirect("/login");
  if (!hasAnyRole(roles, ["owner","management"])) redirect("/app/staff");
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase.from("fitness_tutorials").update({
    instructions, common_mistakes: mistakes || null, safety_notes: safety,
    rights_confirmed: true, reviewed_by: user.id, reviewed_at: now,
    status: "published", updated_at: now,
  }).eq("id", tutorialId).eq("status", "draft").select("id").maybeSingle();
  if (error || !data) redirect("/app/management/learning?result=publish-error");
  revalidatePath("/app/management/learning");
  revalidatePath("/app/learn");
  redirect("/app/management/learning?result=published");
}
