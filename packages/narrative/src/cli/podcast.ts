/** The `podcast` script's entry point. Everything it does lives in `podcastCli.ts`, where it is tested. */
import { parsePodcastArgs, runPodcast } from "./podcastCli.js";

runPodcast(parsePodcastArgs(process.argv.slice(2)));
