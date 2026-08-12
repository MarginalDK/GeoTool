ALTER TABLE `scans` ADD `source` enum('public','team','api') DEFAULT 'public';--> statement-breakpoint
ALTER TABLE `scans` ADD `utmSource` varchar(255);--> statement-breakpoint
ALTER TABLE `scans` ADD `utmMedium` varchar(255);--> statement-breakpoint
ALTER TABLE `scans` ADD `utmCampaign` varchar(255);--> statement-breakpoint
ALTER TABLE `scans` ADD `referrer` varchar(1024);