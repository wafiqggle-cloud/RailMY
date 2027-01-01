import { departuresResponse } from "../../../widget-api.js";
export const onRequestGet = ({ request }) => departuresResponse(request.url);
