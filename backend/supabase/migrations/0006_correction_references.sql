-- References remain inert text in review; only explicit HTTPS links are URL candidates.
alter table dailycards.reports drop constraint reports_source_check;
alter table dailycards.reports add constraint reports_source_check check (
  source is null or (
    char_length(source) <= 1000
    and source !~ '[[:cntrl:]]'
    and source !~* '^(javascript|vbscript|data|file|ftp|blob|mailto|tel|intent|about)[[:space:]]*:'
    and case
      when source ~* '^[a-z][a-z0-9+.-]*://' or source ~* '^https?:' or source ~* '^(//|www\.)'
      then source ~* '^https://([a-z0-9]([a-z0-9.-]*[a-z0-9])?|\[[a-f0-9:]+\])(:[0-9]{1,5})?([/?#][^[:cntrl:]\\]*)?$'
      else true
    end
  )
);
